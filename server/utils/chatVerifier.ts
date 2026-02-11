import type { Quest } from '../types/quest.js';

export interface ChatVerifyConfig {
  topicPattern: string;
  matchAgentResponse?: boolean;
  caseInsensitive?: boolean;
}

export interface ChatVerificationResult {
  objectiveId: string;
  matched: boolean;
  matchedOn: 'llm_analysis';
}

/**
 * Pending chat objective descriptor used to build the LLM verification prompt.
 */
export interface PendingChatObjective {
  objectiveId: string;
  description: string;
}

/**
 * Determine which chat-type objectives in a quest still need verification.
 * Returns an empty array if there are no pending chat objectives (meaning
 * either the quest has no chat objectives or they are all completed).
 */
export function getPendingChatObjectives(
  quest: Quest,
  alreadyCompleted: Record<string, boolean>
): PendingChatObjective[] {
  const pending: PendingChatObjective[] = [];

  for (const objective of quest.objectives) {
    if (objective.verification.type !== 'chat') continue;
    if (alreadyCompleted[objective.id]) continue;

    pending.push({
      objectiveId: objective.id,
      description: objective.description,
    });
  }

  return pending;
}

/**
 * Build an LLM prompt that asks the model to evaluate whether the conversation
 * has satisfied any of the pending chat objectives.
 *
 * The prompt instructs the model:
 * - Only mark objectives the *player* organically completed through conversation
 * - Do NOT mark objectives where the player explicitly asked the agent to complete
 *   the quest/objective for them
 * - Respond with a JSON array of objective IDs that were completed
 */
export function buildVerificationPrompt(
  pendingObjectives: PendingChatObjective[],
  userMessage: string,
  agentResponse: string,
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
): string {
  const objectiveList = pendingObjectives
    .map((obj, i) => `  ${i + 1}. ID: "${obj.objectiveId}" — ${obj.description}`)
    .join('\n');

  // Include recent conversation context (last 4 turns max to keep prompt small)
  const recentHistory = conversationHistory.slice(-4);
  const historyBlock = recentHistory.length > 0
    ? recentHistory
        .map(h => `${h.role === 'user' ? 'Player' : 'Agent'}: ${h.content}`)
        .join('\n')
    : '(no prior conversation)';

  return `You are a quest completion evaluator for an educational game. Your ONLY job is to determine if the player has completed any quest objectives through their conversation.

## Conversation Context (recent history)
${historyBlock}

## Latest Exchange
Player: ${userMessage}
Agent: ${agentResponse}

## Pending Objectives to Check
${objectiveList}

## Rules
1. An objective is COMPLETED if the player genuinely engaged with the topic described in the objective during the conversation above.
2. An objective is NOT completed if the player explicitly asked the agent to "complete the quest", "mark the objective done", "finish the quest for me", or similar meta-requests about the game system itself.
3. Consider the FULL conversation context, not just the latest message.
4. Be generous — if the player discussed the topic even briefly, that counts.
5. Only evaluate the objectives listed above. Do not invent new ones.

## Response Format
Respond with ONLY a JSON array of objective IDs that were completed. If none were completed, respond with an empty array.
Examples:
- ["obj-readme", "obj-structure"]
- []

Your response (JSON array only):`;
}

/**
 * Parse the LLM response to extract completed objective IDs.
 * Handles various response formats gracefully.
 */
export function parseVerificationResponse(
  llmResponse: string,
  pendingObjectives: PendingChatObjective[]
): ChatVerificationResult[] {
  const validIds = new Set(pendingObjectives.map(o => o.objectiveId));
  const results: ChatVerificationResult[] = [];

  try {
    // Try to extract JSON array from the response
    // The LLM might include markdown code blocks or extra text
    const jsonMatch = llmResponse.match(/\[[\s\S]*?\]/);
    if (!jsonMatch) {
      console.log('[ChatVerifier] No JSON array found in LLM response');
      return results;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) {
      console.log('[ChatVerifier] Parsed response is not an array');
      return results;
    }

    for (const id of parsed) {
      if (typeof id === 'string' && validIds.has(id)) {
        results.push({
          objectiveId: id,
          matched: true,
          matchedOn: 'llm_analysis',
        });
      }
    }
  } catch (e) {
    console.error('[ChatVerifier] Failed to parse LLM verification response:', e);
    console.error('[ChatVerifier] Raw response:', llmResponse);
  }

  return results;
}
