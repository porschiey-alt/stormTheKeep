import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import path from 'path';
import { fetchQuestContext } from './questContext.js';
import * as fs from 'fs/promises';

// Define mock base paths using path.join for cross-platform compatibility
const MOCK_QUESTS_PATH = path.join('/mock', 'config', 'quests');

// Mock dependencies
vi.mock('fs/promises');
vi.mock('./configPath.js', () => ({
  resolveConfigPath: vi.fn((p: string) => {
    if (p === 'quests') {
      return Promise.resolve(path.join('/mock', 'config', 'quests'));
    }
    return Promise.resolve(path.join('/mock', 'config', p));
  }),
}));
vi.mock('./progressPath.js', () => ({
  readProgress: vi.fn(),
}));

import { readProgress } from './progressPath.js';

describe('questContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('fetchQuestContext', () => {
    it('should return null when no progress exists', async () => {
      vi.mocked(readProgress).mockResolvedValue(null);

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toBeNull();
    });

    it('should return null when no current quest', async () => {
      vi.mocked(readProgress).mockResolvedValue({
        quests: {
          available: ['quest-1'],
          completed: [],
          current: null,
          progress: {},
        },
      });

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toBeNull();
    });

    it('should return quest context for current quest', async () => {
      // Mock progress data
      vi.mocked(readProgress).mockResolvedValue({
        quests: {
          available: ['lorekeeper-01'],
          completed: [],
          current: 'lorekeeper-01',
          progress: {
            'lorekeeper-01': {
              questId: 'lorekeeper-01',
              startedAt: new Date('2024-01-01'),
              objectiveProgress: {
                'obj-1': true,
                'obj-2': false,
              },
              attempts: 1,
            },
          },
        },
      });

      // Mock filesystem for quest loading
      vi.mocked(fs.readdir).mockImplementation(async (p: any) => {
        if (p === MOCK_QUESTS_PATH) {
          return ['lorekeeper' as any];
        }
        if (p === path.join(MOCK_QUESTS_PATH, 'lorekeeper')) {
          return ['quest-01.json' as any];
        }
        return [];
      });

      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => true,
      } as any);

      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify({
        id: 'lorekeeper-01',
        title: 'Welcome Quest',
        description: 'Learn the basics',
        agent: 'lorekeeper',
        order: 1,
        objectives: [
          {
            id: 'obj-1',
            description: 'Read the README',
            verification: { type: 'manual', config: { confirmationText: 'Done' } },
          },
          {
            id: 'obj-2',
            description: 'Explore the codebase',
            verification: { type: 'manual', config: { confirmationText: 'Done' } },
          },
        ],
        hints: ['Start with the README.md', 'Use the file explorer'],
        verification: { type: 'manual', config: { confirmationText: 'Complete' } },
        completionMessage: 'Great job!',
        xpReward: 100,
      }));

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toEqual({
        questId: 'lorekeeper-01',
        title: 'Welcome Quest',
        description: 'Learn the basics',
        objectives: [
          { id: 'obj-1', description: 'Read the README', completed: true },
          { id: 'obj-2', description: 'Explore the codebase', completed: false },
        ],
        hints: ['Start with the README.md', 'Use the file explorer'],
      });
    });

    it('should return null when current quest is not for the agent', async () => {
      vi.mocked(readProgress).mockResolvedValue({
        quests: {
          available: ['blacksmith-01'],
          completed: [],
          current: 'blacksmith-01',
          progress: {},
        },
      });

      // Mock filesystem for quest loading
      vi.mocked(fs.readdir).mockImplementation(async (p: any) => {
        if (p === MOCK_QUESTS_PATH) {
          return ['blacksmith' as any];
        }
        if (p === path.join(MOCK_QUESTS_PATH, 'blacksmith')) {
          return ['quest-01.json' as any];
        }
        return [];
      });

      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => true,
      } as any);

      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify({
        id: 'blacksmith-01',
        title: 'Blacksmith Quest',
        description: 'Learn to forge',
        agent: 'blacksmith',
        order: 1,
        objectives: [],
        verification: { type: 'manual', config: { confirmationText: 'Complete' } },
        completionMessage: 'Well done!',
        xpReward: 100,
      }));

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toBeNull();
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(readProgress).mockRejectedValue(new Error('File read error'));

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toBeNull();
    });

    it('should unwrap Zustand persist envelope and return quest context', async () => {
      // Mock progress data in Zustand persist envelope format (how the file is actually stored)
      vi.mocked(readProgress).mockResolvedValue({
        state: {
          quests: {
            available: ['lorekeeper-01'],
            completed: [],
            current: 'lorekeeper-01',
            progress: {
              'lorekeeper-01': {
                questId: 'lorekeeper-01',
                startedAt: new Date('2024-01-01'),
                objectiveProgress: {
                  'obj-1': true,
                  'obj-2': false,
                },
                attempts: 1,
              },
            },
          },
        },
        version: 0,
      });

      // Mock filesystem for quest loading
      vi.mocked(fs.readdir).mockImplementation(async (p: any) => {
        if (p === MOCK_QUESTS_PATH) {
          return ['lorekeeper' as any];
        }
        if (p === path.join(MOCK_QUESTS_PATH, 'lorekeeper')) {
          return ['quest-01.json' as any];
        }
        return [];
      });

      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => true,
      } as any);

      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify({
        id: 'lorekeeper-01',
        title: 'Welcome Quest',
        description: 'Learn the basics',
        agent: 'lorekeeper',
        order: 1,
        objectives: [
          {
            id: 'obj-1',
            description: 'Read the README',
            verification: { type: 'manual', config: { confirmationText: 'Done' } },
          },
          {
            id: 'obj-2',
            description: 'Explore the codebase',
            verification: { type: 'manual', config: { confirmationText: 'Done' } },
          },
        ],
        hints: ['Start with the README.md', 'Use the file explorer'],
        verification: { type: 'manual', config: { confirmationText: 'Complete' } },
        completionMessage: 'Great job!',
        xpReward: 100,
      }));

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toEqual({
        questId: 'lorekeeper-01',
        title: 'Welcome Quest',
        description: 'Learn the basics',
        objectives: [
          { id: 'obj-1', description: 'Read the README', completed: true },
          { id: 'obj-2', description: 'Explore the codebase', completed: false },
        ],
        hints: ['Start with the README.md', 'Use the file explorer'],
      });
    });

    it('should return null for Zustand envelope with no current quest', async () => {
      vi.mocked(readProgress).mockResolvedValue({
        state: {
          quests: {
            available: [],
            completed: ['lorekeeper-01'],
            current: null,
            progress: {},
          },
        },
        version: 0,
      });

      const result = await fetchQuestContext('lorekeeper');

      expect(result).toBeNull();
    });
  });
});
