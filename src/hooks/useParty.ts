import { useCallback, useMemo } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import type { AgentId, Agent, AgentAbility } from '@/types/agent';

const AGENT_UNLOCK_ORDER: AgentId[] = ['lorekeeper', 'blacksmith', 'boredguy', 'protege', 'wizard'];

interface AgentWithStatus extends Agent {
  isUnlocked: boolean;
  isActive: boolean;
  xp: number;
}

export function useParty() {
  const { party, setActiveAgent } = useGameStore();
  const { agents, getAgent, getQuestsByAgent } = useConfigStore();

  // Get all agents with their unlock status
  const allAgents = useMemo((): AgentWithStatus[] => {
    return AGENT_UNLOCK_ORDER.map(agentId => ({
      ...agents[agentId],
      isUnlocked: party.unlockedAgents.includes(agentId),
      isActive: party.activeAgent === agentId,
      xp: party.agentXP[agentId] || 0,
    }));
  }, [agents, party]);

  // Get unlocked agents
  const unlockedAgents = useMemo(() => {
    return allAgents.filter((a: AgentWithStatus) => a.isUnlocked);
  }, [allAgents]);

  // Get locked agents
  const lockedAgents = useMemo(() => {
    return allAgents.filter((a: AgentWithStatus) => !a.isUnlocked);
  }, [allAgents]);

  // Get active agent
  const activeAgent = useMemo((): AgentWithStatus | null => {
    if (!party.activeAgent) return null;
    return allAgents.find((a: AgentWithStatus) => a.id === party.activeAgent) || null;
  }, [party.activeAgent, allAgents]);

  // Get next agent to unlock
  const nextAgentToUnlock = useMemo(() => {
    const nextIndex = party.unlockedAgents.length;
    if (nextIndex >= AGENT_UNLOCK_ORDER.length) return null;
    return agents[AGENT_UNLOCK_ORDER[nextIndex]];
  }, [party.unlockedAgents, agents]);

  // Select an agent
  const selectAgent = useCallback((agentId: AgentId) => {
    if (party.unlockedAgents.includes(agentId)) {
      setActiveAgent(agentId);
    }
  }, [party.unlockedAgents, setActiveAgent]);

  // Get agent level based on XP
  const getAgentLevel = useCallback((agentId: AgentId): number => {
    const xp = party.agentXP[agentId] || 0;
    return Math.floor(Math.sqrt(xp / 50)) + 1;
  }, [party.agentXP]);

  // Get unlocked abilities for an agent
  const getUnlockedAbilities = useCallback((agentId: AgentId): AgentAbility[] => {
    const agent = agents[agentId];
    const level = getAgentLevel(agentId);
    return agent.abilities.filter((a: AgentAbility) => a.unlockLevel <= level);
  }, [agents, getAgentLevel]);

  // Check if an agent can be interacted with (unlocked and has quests)
  const canInteractWithAgent = useCallback((agentId: AgentId): boolean => {
    if (!party.unlockedAgents.includes(agentId)) return false;
    const quests = getQuestsByAgent(agentId);
    return quests.length > 0;
  }, [party.unlockedAgents, getQuestsByAgent]);

  return {
    allAgents,
    unlockedAgents,
    lockedAgents,
    activeAgent,
    nextAgentToUnlock,
    selectAgent,
    getAgentLevel,
    getUnlockedAbilities,
    canInteractWithAgent,
    getAgent,
  };
}
