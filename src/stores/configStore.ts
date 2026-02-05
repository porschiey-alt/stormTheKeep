import { create } from 'zustand';
import type { StormTheKeepConfig } from '@/types/config';
import type { Quest } from '@/types/quest';
import { DEFAULT_AGENTS, type Agent, type AgentId } from '@/types/agent';

/**
 * Loading stage for the loading screen progress indicator
 */
export type LoadingStage = 'connecting' | 'config' | 'quests' | 'copilot' | 'ready';

/**
 * Copilot ACP status
 */
export interface CopilotStatus {
  available: boolean;
  mode: 'acp' | 'unavailable';
  sessionReady: boolean;
  loggedIn?: boolean;
  loginMethod?: string;
  error?: string;
  checked: boolean;
}

interface ConfigStore {
  // State
  config: StormTheKeepConfig | null;
  quests: Quest[];
  agents: Record<AgentId, Agent>;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  loadingStage: LoadingStage;
  copilotStatus: CopilotStatus;
  
  // Actions
  setConfig: (config: StormTheKeepConfig) => void;
  setQuests: (quests: Quest[]) => void;
  setAgents: (agents: Record<AgentId, Agent>) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setLoaded: (loaded: boolean) => void;
  setLoadingStage: (stage: LoadingStage) => void;
  setCopilotStatus: (status: CopilotStatus) => void;
  
  // Selectors
  getQuestsByAgent: (agentId: AgentId) => Quest[];
  getQuestById: (questId: string) => Quest | undefined;
  getAgent: (agentId: AgentId) => Agent;
}

// Fallback config if loading fails
export const defaultConfig: StormTheKeepConfig = {
  repo: {
    name: 'Unknown Repository',
    description: 'A mysterious codebase awaits your exploration...',
    welcomeMessage: 'Welcome, brave developer! Your journey begins here.',
    techStack: [],
  },
  progression: {
    questsPerAgent: 5,
    allowSkip: false,
    showLockedQuests: true,
  },
  aiIntegration: {
    provider: 'none',
  },
};

export const useConfigStore = create<ConfigStore>((set, get) => ({
  // Initial state
  config: null,
  quests: [],
  agents: DEFAULT_AGENTS,
  isLoaded: false,
  isLoading: false,
  error: null,
  loadingStage: 'connecting' as LoadingStage,
  copilotStatus: {
    available: false,
    mode: 'unavailable' as const,
    sessionReady: false,
    checked: false,
  },
  
  // Actions
  setConfig: (config) => set({ config }),
  
  setQuests: (quests) => set({ quests }),
  
  setAgents: (agents) => set({ agents }),
  
  setLoading: (isLoading) => set({ isLoading }),
  
  setError: (error) => set({ error }),
  
  setLoaded: (isLoaded) => set({ isLoaded }),
  
  setLoadingStage: (loadingStage) => set({ loadingStage }),
  
  setCopilotStatus: (copilotStatus) => set({ copilotStatus }),
  
  // Selectors
  getQuestsByAgent: (agentId) => {
    return get().quests
      .filter((q) => q.agent === agentId)
      .sort((a, b) => a.order - b.order);
  },
  
  getQuestById: (questId) => {
    return get().quests.find((q) => q.id === questId);
  },
  
  getAgent: (agentId) => {
    return get().agents[agentId];
  },
}));
