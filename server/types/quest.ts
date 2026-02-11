import type { AgentId } from '../services/copilotBridge.js';

// Quest definition types (subset needed by server)
export interface Quest {
  id: string;
  title: string;
  description: string;
  agent: AgentId;
  order: number;
  objectives: QuestObjective[];
  hints?: string[];
  resources?: ResourceLink[];
  verification: VerificationConfig;
  completionMessage: string;
  xpReward: number;
  storyText?: string;
}

export interface QuestObjective {
  id: string;
  description: string;
  verification: VerificationConfig;
  optional?: boolean;
}

export interface ResourceLink {
  title: string;
  url: string;
  type: 'docs' | 'video' | 'code' | 'external';
}

// Verification configuration types
export type VerificationType = 'manual' | 'file' | 'command' | 'git' | 'env' | 'composite' | 'chat';

export interface VerificationConfig {
  type: VerificationType;
  config: unknown; // Simplified for server use
}

// Quest state types
export interface QuestProgress {
  questId: string;
  startedAt: Date;
  completedAt?: Date;
  objectiveProgress: Record<string, boolean>;
  attempts: number;
}

export interface QuestState {
  available: string[];
  completed: string[];
  current: string | null;
  progress: Record<string, QuestProgress>;
}

// Quest context for injecting into agent prompts
export interface QuestContext {
  questId: string;
  title: string;
  description: string;
  objectives: Array<{
    id: string;
    description: string;
    completed: boolean;
  }>;
  hints?: string[];
}

// Player progress data structure
export interface PlayerProgress {
  player?: {
    name: string;
    createdAt: string;
    totalXP: number;
    level: number;
  };
  party?: {
    unlockedAgents: string[];
    activeAgent: string | null;
    agentXP: Record<string, number>;
  };
  quests?: QuestState;
  ui?: {
    currentScreen: string;
    dialogOpen: boolean;
    currentDialog: unknown;
    sidebarCollapsed: boolean;
    soundEnabled: boolean;
    animationsEnabled: boolean;
    agentNotifications: Record<string, boolean>;
  };
  hasCheckedCopilotLogin?: boolean;
}
