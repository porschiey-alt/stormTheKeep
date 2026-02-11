import { describe, it, expect, vi } from 'vitest';
import {
  getPendingChatObjectives,
  buildVerificationPrompt,
  parseVerificationResponse,
  type PendingChatObjective,
} from './chatVerifier.js';
import type { Quest } from '../types/quest.js';

/**
 * Helper to build a minimal Quest with chat-type objectives.
 */
function makeQuest(objectives: Quest['objectives']): Quest {
  return {
    id: 'test-quest',
    title: 'Test Quest',
    description: 'A quest for testing',
    agent: 'lorekeeper',
    order: 1,
    objectives,
    verification: { type: 'manual', config: {} },
    completionMessage: 'Done!',
    xpReward: 100,
  };
}

describe('getPendingChatObjectives', () => {
  it('should return only chat-type objectives that are not completed', () => {
    const quest = makeQuest([
      {
        id: 'obj-manual',
        description: 'A manual objective',
        verification: { type: 'manual', config: { confirmationText: 'Done' } },
      },
      {
        id: 'obj-chat-1',
        description: 'Ask about git',
        verification: { type: 'chat', config: { topicPattern: 'git' } },
      },
      {
        id: 'obj-chat-2',
        description: 'Ask about branching',
        verification: { type: 'chat', config: { topicPattern: 'branch' } },
      },
    ]);

    const pending = getPendingChatObjectives(quest, { 'obj-chat-1': true });

    expect(pending).toHaveLength(1);
    expect(pending[0].objectiveId).toBe('obj-chat-2');
    expect(pending[0].description).toBe('Ask about branching');
  });

  it('should return empty array when all chat objectives are completed', () => {
    const quest = makeQuest([
      {
        id: 'obj-chat-1',
        description: 'Ask about git',
        verification: { type: 'chat', config: { topicPattern: 'git' } },
      },
    ]);

    const pending = getPendingChatObjectives(quest, { 'obj-chat-1': true });
    expect(pending).toHaveLength(0);
  });

  it('should return empty array when there are no chat objectives', () => {
    const quest = makeQuest([
      {
        id: 'obj-manual',
        description: 'A manual objective',
        verification: { type: 'manual', config: { confirmationText: 'Done' } },
      },
    ]);

    const pending = getPendingChatObjectives(quest, {});
    expect(pending).toHaveLength(0);
  });

  it('should return all chat objectives when none are completed', () => {
    const quest = makeQuest([
      {
        id: 'obj-chat-1',
        description: 'Ask about git',
        verification: { type: 'chat', config: { topicPattern: 'git' } },
      },
      {
        id: 'obj-chat-2',
        description: 'Ask about Docker',
        verification: { type: 'chat', config: { topicPattern: 'docker' } },
      },
    ]);

    const pending = getPendingChatObjectives(quest, {});
    expect(pending).toHaveLength(2);
  });
});

describe('buildVerificationPrompt', () => {
  it('should build a prompt with objective descriptions and conversation context', () => {
    const pendingObjectives: PendingChatObjective[] = [
      { objectiveId: 'obj-1', description: 'Ask about git' },
      { objectiveId: 'obj-2', description: 'Discuss branching strategy' },
    ];

    const prompt = buildVerificationPrompt(
      pendingObjectives,
      'Tell me about git branching',
      'Git branching allows you to diverge from the main line of development...',
      [{ role: 'user', content: 'Hello' }, { role: 'assistant', content: 'Welcome!' }]
    );

    // Check that the prompt includes the objectives
    expect(prompt).toContain('obj-1');
    expect(prompt).toContain('obj-2');
    expect(prompt).toContain('Ask about git');
    expect(prompt).toContain('Discuss branching strategy');

    // Check that it includes the latest exchange
    expect(prompt).toContain('Tell me about git branching');
    expect(prompt).toContain('Git branching allows you');

    // Check that it includes conversation history
    expect(prompt).toContain('Hello');
    expect(prompt).toContain('Welcome!');

    // Check that it includes safeguard instructions
    expect(prompt).toContain('complete the quest');
    expect(prompt).toContain('JSON array');
  });

  it('should handle empty conversation history', () => {
    const pendingObjectives: PendingChatObjective[] = [
      { objectiveId: 'obj-1', description: 'Ask about git' },
    ];

    const prompt = buildVerificationPrompt(
      pendingObjectives,
      'Tell me about git',
      'Git is a version control system...',
      []
    );

    expect(prompt).toContain('no prior conversation');
    expect(prompt).toContain('obj-1');
  });
});

describe('parseVerificationResponse', () => {
  const pendingObjectives: PendingChatObjective[] = [
    { objectiveId: 'obj-1', description: 'Ask about git' },
    { objectiveId: 'obj-2', description: 'Discuss branching' },
    { objectiveId: 'obj-3', description: 'Learn about Docker' },
  ];

  it('should parse a clean JSON array response', () => {
    const results = parseVerificationResponse('["obj-1", "obj-2"]', pendingObjectives);

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      objectiveId: 'obj-1',
      matched: true,
      matchedOn: 'llm_analysis',
    });
    expect(results[1]).toEqual({
      objectiveId: 'obj-2',
      matched: true,
      matchedOn: 'llm_analysis',
    });
  });

  it('should parse an empty JSON array', () => {
    const results = parseVerificationResponse('[]', pendingObjectives);
    expect(results).toHaveLength(0);
  });

  it('should extract JSON array from markdown code blocks', () => {
    const response = '```json\n["obj-1"]\n```';
    const results = parseVerificationResponse(response, pendingObjectives);

    expect(results).toHaveLength(1);
    expect(results[0].objectiveId).toBe('obj-1');
  });

  it('should extract JSON array from mixed text', () => {
    const response = 'Based on the conversation, the completed objectives are: ["obj-2", "obj-3"]';
    const results = parseVerificationResponse(response, pendingObjectives);

    expect(results).toHaveLength(2);
    expect(results.map(r => r.objectiveId)).toEqual(['obj-2', 'obj-3']);
  });

  it('should filter out invalid objective IDs', () => {
    const results = parseVerificationResponse('["obj-1", "obj-invalid", "obj-2"]', pendingObjectives);

    expect(results).toHaveLength(2);
    expect(results.map(r => r.objectiveId)).toEqual(['obj-1', 'obj-2']);
  });

  it('should handle non-string values in the array gracefully', () => {
    const results = parseVerificationResponse('["obj-1", 42, null, "obj-2"]', pendingObjectives);

    expect(results).toHaveLength(2);
    expect(results.map(r => r.objectiveId)).toEqual(['obj-1', 'obj-2']);
  });

  it('should return empty array for non-JSON response', () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const results = parseVerificationResponse('I think the objectives are completed.', pendingObjectives);

    expect(results).toHaveLength(0);
    consoleSpy.mockRestore();
  });

  it('should return empty array for malformed JSON', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const results = parseVerificationResponse('[invalid json}', pendingObjectives);

    expect(results).toHaveLength(0);
    consoleSpy.mockRestore();
  });
});
