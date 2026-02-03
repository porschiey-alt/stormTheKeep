import { useCallback, useEffect, useRef } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import type { Quest, VerificationResult } from '@/types/quest';
import type { AgentId } from '@/types/agent';

const AGENT_UNLOCK_ORDER: AgentId[] = ['lorekeeper', 'blacksmith', 'boredguy', 'protege', 'wizard'];

export function useQuest() {
  const { 
    quests: questState, 
    party,
    startQuest: startQuestAction,
    completeQuest: completeQuestAction,
    completeObjective: completeObjectiveAction,
    setCurrentQuest,
    addXP,
    addAgentXP,
    unlockAgent,
    openDialog,
  } = useGameStore();
  
  const {
    quests: allQuests,
    getQuestById,
    getQuestsByAgent,
    getAgent,
  } = useConfigStore();

  // Get current quest
  const currentQuest = questState.current ? getQuestById(questState.current) : null;

  // Check if a quest is available
  const isQuestAvailable = useCallback((questId: string): boolean => {
    const quest = getQuestById(questId);
    if (!quest) return false;

    // Check if agent is unlocked
    if (!party.unlockedAgents.includes(quest.agent)) {
      return false;
    }

    // Check if previous quests for this agent are complete
    const agentQuests = getQuestsByAgent(quest.agent);
    const questIndex = agentQuests.findIndex((q: Quest) => q.id === questId);
    
    for (let i = 0; i < questIndex; i++) {
      if (!questState.completed.includes(agentQuests[i].id)) {
        return false;
      }
    }

    return true;
  }, [party.unlockedAgents, questState.completed, getQuestById, getQuestsByAgent]);

  // Check if a quest is completed
  const isQuestCompleted = useCallback((questId: string): boolean => {
    return questState.completed.includes(questId);
  }, [questState.completed]);

  // Get progress for an agent
  const getAgentProgress = useCallback((agentId: AgentId) => {
    const agentQuests = getQuestsByAgent(agentId);
    const completedCount = agentQuests.filter((q: Quest) => questState.completed.includes(q.id)).length;
    return {
      completed: completedCount,
      total: agentQuests.length,
      percentage: agentQuests.length > 0 ? (completedCount / agentQuests.length) * 100 : 0,
    };
  }, [getQuestsByAgent, questState.completed]);

  // Check and unlock next agent
  // Note: justCompletedQuestId is passed because state updates may not have propagated yet
  const checkAgentUnlock = useCallback((completedAgentId: AgentId, justCompletedQuestId?: string) => {
    const agentQuests = getQuestsByAgent(completedAgentId);
    
    // Count completed quests, including the one that was just completed (may not be in state yet)
    const completedCount = agentQuests.filter((q: Quest) =>
      questState.completed.includes(q.id) || q.id === justCompletedQuestId
    ).length;
    
    // Unlock when all quests for this agent are complete (100% progress)
    // This ensures agents unlock even if they have fewer quests than questsPerAgent
    if (agentQuests.length > 0 && completedCount >= agentQuests.length) {
      const currentIndex = AGENT_UNLOCK_ORDER.indexOf(completedAgentId);
      const nextAgentId = AGENT_UNLOCK_ORDER[currentIndex + 1];
      
      if (nextAgentId && !party.unlockedAgents.includes(nextAgentId)) {
        unlockAgent(nextAgentId);
        const agent = getAgent(nextAgentId);
        
        openDialog({
          type: 'agent',
          title: 'New Party Member!',
          message: agent.unlockMessage,
          agentId: nextAgentId,
          actions: [
            {
              label: 'Welcome to the Party!',
              action: () => {},
              variant: 'primary',
            },
          ],
        });
      }
    }
  }, [getQuestsByAgent, questState.completed, party.unlockedAgents, unlockAgent, getAgent, openDialog]);

  // Start a quest
  const startQuest = useCallback((questId: string) => {
    if (!isQuestAvailable(questId)) {
      console.warn('Quest not available:', questId);
      return;
    }
    startQuestAction(questId);
  }, [isQuestAvailable, startQuestAction]);

  // Verify quest completion
  const verifyQuest = useCallback(async (questId: string): Promise<VerificationResult> => {
    const quest = getQuestById(questId);
    if (!quest) {
      return { success: false, message: 'Quest not found' };
    }

    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questId,
          verification: quest.verification,
        }),
      });

      const result: VerificationResult = await response.json();
      return result;
    } catch (error) {
      return {
        success: false,
        message: 'Verification failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }, [getQuestById]);

  // Complete a quest
  const completeQuest = useCallback(async (questId: string, skipVerification = false) => {
    const quest = getQuestById(questId);
    if (!quest) return;

    if (!skipVerification) {
      const result = await verifyQuest(questId);
      if (!result.success) {
        openDialog({
          type: 'error',
          title: 'Quest Not Complete',
          message: result.message,
          actions: [
            {
              label: 'Try Again',
              action: () => {},
              variant: 'primary',
            },
          ],
        });
        return;
      }
    }

    completeQuestAction(questId);
    addXP(quest.xpReward);
    addAgentXP(quest.agent, quest.xpReward);

    // Check for agent unlock - pass the questId since state may not have updated yet
    checkAgentUnlock(quest.agent, questId);

    // Show completion dialog
    openDialog({
      type: 'quest',
      title: 'Quest Complete!',
      message: quest.completionMessage,
      actions: [
        {
          label: 'Continue',
          action: () => {},
          variant: 'primary',
        },
      ],
    });
  }, [getQuestById, verifyQuest, completeQuestAction, addXP, addAgentXP, checkAgentUnlock, openDialog]);

  // Verify and complete an objective
  const completeObjective = useCallback(async (questId: string, objectiveId: string) => {
    const quest = getQuestById(questId);
    if (!quest) return;

    const objective = quest.objectives.find((o) => o.id === objectiveId);
    if (!objective) return;

    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questId,
          objectiveId,
          verification: objective.verification,
        }),
      });

      const result: VerificationResult = await response.json();
      
      if (result.success) {
        completeObjectiveAction(questId, objectiveId);
      }
      
      return result;
    } catch (error) {
      return {
        success: false,
        message: 'Verification failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }, [getQuestById, completeObjectiveAction]);

  // Check for any agents that should be unlocked based on current progress
  // This handles cases where quests were completed before a bug fix
  const syncAgentUnlocks = useCallback(() => {
    // Go through each agent in order and check if they should be unlocked
    for (let i = 0; i < AGENT_UNLOCK_ORDER.length - 1; i++) {
      const currentAgentId = AGENT_UNLOCK_ORDER[i];
      const nextAgentId = AGENT_UNLOCK_ORDER[i + 1];
      
      // Skip if the current agent isn't unlocked
      if (!party.unlockedAgents.includes(currentAgentId)) {
        continue;
      }
      
      // Skip if the next agent is already unlocked
      if (party.unlockedAgents.includes(nextAgentId)) {
        continue;
      }
      
      // Check if all quests for the current agent are complete
      const agentQuests = getQuestsByAgent(currentAgentId);
      const completedCount = agentQuests.filter((q: Quest) =>
        questState.completed.includes(q.id)
      ).length;
      
      if (agentQuests.length > 0 && completedCount >= agentQuests.length) {
        // This agent's quests are all complete, unlock the next agent
        unlockAgent(nextAgentId);
        const agent = getAgent(nextAgentId);
        
        openDialog({
          type: 'agent',
          title: 'New Party Member!',
          message: agent.unlockMessage,
          agentId: nextAgentId,
          actions: [
            {
              label: 'Welcome to the Party!',
              action: () => {},
              variant: 'primary',
            },
          ],
        });
        
        // Only unlock one at a time, the next render will catch the next one
        break;
      }
    }
  }, [party.unlockedAgents, getQuestsByAgent, questState.completed, unlockAgent, getAgent, openDialog]);

  // Run sync on mount to fix any missing unlocks from before bug fixes
  const hasSynced = useRef(false);
  useEffect(() => {
    if (!hasSynced.current && party.unlockedAgents.length > 0) {
      hasSynced.current = true;
      syncAgentUnlocks();
    }
  }, [syncAgentUnlocks, party.unlockedAgents]);

  return {
    currentQuest,
    allQuests,
    questState,
    isQuestAvailable,
    isQuestCompleted,
    getAgentProgress,
    startQuest,
    completeQuest,
    completeObjective,
    verifyQuest,
    setCurrentQuest,
    syncAgentUnlocks,
  };
}
