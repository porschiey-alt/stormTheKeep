import fs from 'fs/promises';
import path from 'path';
import { resolveConfigPath } from './configPath.js';
import { readProgress } from './progressPath.js';
import type { AgentId } from '../services/copilotBridge.js';
import type { Quest, QuestProgress, QuestContext, PlayerProgress } from '../types/quest.js';

// Re-export QuestContext for convenience
export type { QuestContext } from '../types/quest.js';

/**
 * The progress file may be stored in the Zustand persist envelope format:
 *   { state: { player, party, quests, ... }, version: number }
 * or directly as PlayerProgress (e.g. in tests).
 * This helper unwraps the envelope when present.
 */
export function unwrapProgress(raw: object): PlayerProgress | null {
  const data = raw as Record<string, unknown>;

  // Zustand persist envelope: { state: { ... }, version: number }
  if ('state' in data && typeof data.state === 'object' && data.state !== null) {
    return data.state as PlayerProgress;
  }

  // Direct PlayerProgress (has quests at the top level)
  if ('quests' in data) {
    return data as unknown as PlayerProgress;
  }

  return null;
}

/**
 * Load all quests from the config directory
 */
export async function loadAllQuests(): Promise<Quest[]> {
  const questsPath = await resolveConfigPath('quests');
  const quests: Quest[] = [];
  const agentDirs = await fs.readdir(questsPath);

  for (const agentDir of agentDirs) {
    const agentPath = path.join(questsPath, agentDir);
    const stat = await fs.stat(agentPath);
    
    if (stat.isDirectory()) {
      const questFiles = await fs.readdir(agentPath);
      
      for (const questFile of questFiles) {
        if (questFile.endsWith('.json')) {
          const questData = await fs.readFile(path.join(agentPath, questFile), 'utf-8');
          const quest = JSON.parse(questData) as Quest;
          quests.push(quest);
        }
      }
    }
  }

  return quests;
}

/**
 * Infer the active quest for an agent when `questState.current` is null.
 * Looks for the first incomplete quest (sorted by `order`) that either:
 *   1. Has partial objective progress (some objectives done, not all required ones), or
 *   2. Is the next quest in sequence after the last completed one.
 */
function inferActiveQuestForAgent(
  agentId: AgentId,
  allQuests: Quest[],
  questState: import('../types/quest.js').QuestState
): Quest | null {
  const agentQuests = allQuests
    .filter(q => q.agent === agentId)
    .sort((a, b) => a.order - b.order);

  const completedSet = new Set(questState.completed || []);

  for (const quest of agentQuests) {
    // Skip completed quests
    if (completedSet.has(quest.id)) continue;

    const progress = questState.progress?.[quest.id];

    // If this quest has any objective progress at all, it's the active one
    if (progress && progress.objectiveProgress) {
      const hasAnyProgress = Object.values(progress.objectiveProgress).some(v => v === true);
      if (hasAnyProgress) {
        return quest;
      }
    }

    // Otherwise, this is the first incomplete quest in order — treat it as active
    return quest;
  }

  return null;
}

/**
 * Shared helper to resolve the current quest for an agent.
 * Returns the quest, quest state, and objective progress, or null if not available.
 */
async function resolveCurrentQuest(agentId: AgentId): Promise<{
  quest: Quest;
  questState: import('../types/quest.js').QuestState;
  objectiveProgress: Record<string, boolean>;
} | null> {
  const raw = await readProgress();
  if (!raw) {
    console.log(`[QuestContext] No progress file found for ${agentId}`);
    return null;
  }

  const progress = unwrapProgress(raw);
  if (!progress || !progress.quests) {
    console.log(`[QuestContext] No quest state found in progress data for ${agentId}`);
    return null;
  }

  const questState = progress.quests;
  const currentQuestId = questState.current;
  const allQuests = await loadAllQuests();

  // If there's an explicit current quest, use it
  if (currentQuestId) {
    const currentQuest = allQuests.find(q => q.id === currentQuestId);

    if (!currentQuest || currentQuest.agent !== agentId) {
      console.log(`[QuestContext] Quest ${currentQuestId} not found or not for agent ${agentId}`);
      return null;
    }

    const questProgress: QuestProgress | undefined = questState.progress?.[currentQuestId];
    const objectiveProgress = questProgress?.objectiveProgress || {};

    return { quest: currentQuest, questState, objectiveProgress };
  }

  // Fallback: infer active quest when `current` is null.
  // This handles cases where completeQuest() cleared `current` but the user
  // is still chatting, or when objectives were completed without startQuest().
  const inferredQuest = inferActiveQuestForAgent(agentId, allQuests, questState);
  if (inferredQuest) {
    console.log(`[QuestContext] Inferred active quest for ${agentId}: ${inferredQuest.id} (current was null)`);
    const questProgress: QuestProgress | undefined = questState.progress?.[inferredQuest.id];
    const objectiveProgress = questProgress?.objectiveProgress || {};
    return { quest: inferredQuest, questState, objectiveProgress };
  }

  console.log(`[QuestContext] No active quest for ${agentId}`);
  return null;
}

/**
 * Fetch the current quest context for an agent
 * Returns null if no active quest for the agent
 */
export async function fetchQuestContext(agentId: AgentId): Promise<QuestContext | null> {
  try {
    const resolved = await resolveCurrentQuest(agentId);
    if (!resolved) return null;

    const { quest, objectiveProgress } = resolved;

    const questContext: QuestContext = {
      questId: quest.id,
      title: quest.title,
      description: quest.description,
      objectives: quest.objectives.map(obj => ({
        id: obj.id,
        description: obj.description,
        completed: objectiveProgress[obj.id] === true,
      })),
      hints: quest.hints,
    };

    console.log(`[QuestContext] Loaded quest context for ${agentId}: ${questContext.title} (${questContext.objectives.length} objectives)`);
    return questContext;
  } catch (error) {
    console.error('Error fetching quest context:', error);
    return null;
  }
}

/**
 * Fetch the full quest definition for an agent's current quest.
 * Returns null if no active quest for the agent.
 */
export async function fetchCurrentQuest(agentId: AgentId): Promise<Quest | null> {
  try {
    const resolved = await resolveCurrentQuest(agentId);
    return resolved ? resolved.quest : null;
  } catch (error) {
    console.error('Error fetching current quest:', error);
    return null;
  }
}
