import type { AgentId } from './agent';

// Learning path determines progression mode
export type LearningPath = 'guided' | 'explorer';

// Player state
export interface Player {
  name: string;
  createdAt: string;
  totalXP: number;
  level: number;
  learningPath: LearningPath;
}

// Party state
export interface PartyState {
  unlockedAgents: AgentId[];
  activeAgent: AgentId | null;
  agentXP: Record<AgentId, number>;
}

// UI state
export type ScreenType = 'intro' | 'hub' | 'quest' | 'party' | 'settings';

// First Time User Experience state
export interface FTUEState {
  hasSeenLorekeeper: boolean;
  hasClickedFirstQuest: boolean;
  hasStartedFirstQuest: boolean;
  hasUnlockedSecondAgent: boolean;
  completedFTUE: boolean;
}

export interface UIState {
  currentScreen: ScreenType;
  dialogOpen: boolean;
  currentDialog: DialogContent | null;
  sidebarCollapsed: boolean;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  questDetailPinned: boolean;
  questPanelOpen: boolean;
  // Track which agents have unread messages (notification badges)
  agentNotifications: Record<AgentId, boolean>;
}

export interface DialogContent {
  type: 'agent' | 'quest' | 'confirmation' | 'info' | 'error';
  title: string;
  message: string;
  agentId?: AgentId;
  actions?: DialogAction[];
}

export interface DialogAction {
  label: string;
  action: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}

// Complete game state
export interface GameState {
  player: Player;
  party: PartyState;
  quests: import('./quest').QuestState;
  ui: UIState;
  ftue: FTUEState;
}

// Initial state
export const INITIAL_PLAYER: Player = {
  name: '',
  createdAt: '',
  totalXP: 0,
  level: 1,
  learningPath: 'guided',
};

export const INITIAL_PARTY: PartyState = {
  unlockedAgents: [],
  activeAgent: null,
  agentXP: {
    lorekeeper: 0,
    blacksmith: 0,
    boredguy: 0,
    protege: 0,
    wizard: 0,
  },
};

export const INITIAL_UI: UIState = {
  currentScreen: 'intro',
  dialogOpen: false,
  currentDialog: null,
  sidebarCollapsed: false,
  soundEnabled: true,
  animationsEnabled: true,
  questDetailPinned: true,
  questPanelOpen: false,
  agentNotifications: {
    lorekeeper: false,
    blacksmith: false,
    boredguy: false,
    protege: false,
    wizard: false,
  },
};

export const INITIAL_FTUE: FTUEState = {
  hasSeenLorekeeper: false,
  hasClickedFirstQuest: false,
  hasStartedFirstQuest: false,
  hasUnlockedSecondAgent: false,
  completedFTUE: false,
};
