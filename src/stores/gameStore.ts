import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createServerStorage } from '@/utils/serverStorage';
import { telemetry } from '@/services/telemetry';
import type { 
  Player, 
  PartyState, 
  UIState, 
  DialogContent,
  FTUEState,
  LearningPath 
} from '@/types/game';
import type { AgentId } from '@/types/agent';
import type { QuestState } from '@/types/quest';

interface FeedbackState {
  firstQuestFeedbackShown: boolean;
  lorekeeperThreeQuestsFeedbackShown: boolean;
}

interface GameStore {
  // State
  player: Player;
  party: PartyState;
  quests: QuestState;
  ui: UIState;
  feedback: FeedbackState;
  ftue: FTUEState;
  hasCheckedCopilotLogin: boolean;
  
  // Player actions
  setPlayerName: (name: string) => void;
  addXP: (amount: number) => void;
  setLearningPath: (path: LearningPath) => void;
  
  // Party actions
  unlockAgent: (agentId: AgentId) => void;
  setActiveAgent: (agentId: AgentId | null) => void;
  addAgentXP: (agentId: AgentId, amount: number) => void;
  
  // Quest actions
  setCurrentQuest: (questId: string | null) => void;
  completeQuest: (questId: string) => void;
  completeObjective: (questId: string, objectiveId: string) => void;
  setAvailableQuests: (questIds: string[]) => void;
  startQuest: (questId: string) => void;
  
  // UI actions
  setScreen: (screen: UIState['currentScreen']) => void;
  openDialog: (dialog: DialogContent) => void;
  closeDialog: () => void;
  toggleSidebar: () => void;
  toggleSound: () => void;
  toggleAnimations: () => void;
  toggleQuestDetailPin: () => void;
  setQuestPanelOpen: (open: boolean) => void;
  setAgentNotification: (agentId: AgentId, hasNotification: boolean) => void;
  clearAgentNotification: (agentId: AgentId) => void;
  
  // Feedback actions
  markFirstQuestFeedbackShown: () => void;
  markLorekeeperThreeQuestsFeedbackShown: () => void;
  
  // FTUE actions
  markLorekeeperSeen: () => void;
  markFirstQuestClicked: () => void;
  markFirstQuestStarted: () => void;
  markSecondAgentUnlocked: () => void;
  completeFTUE: () => void;
  
  // Copilot actions
  markCopilotLoginChecked: () => void;
  
  // Reset
  resetProgress: () => void;
}

const initialQuestState: QuestState = {
  available: [],
  completed: [],
  current: null,
  progress: {},
};

const initialFeedbackState: FeedbackState = {
  firstQuestFeedbackShown: false,
  lorekeeperThreeQuestsFeedbackShown: false,
};

const initialPlayerState: Player = {
  name: '',
  createdAt: '',
  totalXP: 0,
  level: 1,
  learningPath: 'guided',
};

const initialPartyState: PartyState = {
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

const initialUIState: UIState = {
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

const initialFTUEState: FTUEState = {
  hasSeenLorekeeper: false,
  hasClickedFirstQuest: false,
  hasStartedFirstQuest: false,
  hasUnlockedSecondAgent: false,
  completedFTUE: false,
};

// Calculate level from XP (simple formula: level = floor(sqrt(xp / 100)) + 1)
const calculateLevel = (xp: number): number => {
  return Math.floor(Math.sqrt(xp / 100)) + 1;
};

export const useGameStore = create<GameStore>()(
  persist(
    (set, _get) => ({
      // Initial state
      player: initialPlayerState,
      party: initialPartyState,
      quests: initialQuestState,
      ui: initialUIState,
      feedback: initialFeedbackState,
      ftue: initialFTUEState,
      hasCheckedCopilotLogin: false,
      
      // Player actions
      setPlayerName: (name) => set((state) => ({
        player: {
          ...state.player,
          name,
          createdAt: state.player.createdAt || new Date().toISOString(),
        },
      })),
      
      addXP: (amount) => set((state) => {
        const newXP = state.player.totalXP + amount;
        return {
          player: {
            ...state.player,
            totalXP: newXP,
            level: calculateLevel(newXP),
          },
        };
      }),
      
      setLearningPath: (path) => set((state) => ({
        player: { ...state.player, learningPath: path },
      })),
      
      // Party actions
      unlockAgent: (agentId) => set((state) => {
        if (state.party.unlockedAgents.includes(agentId)) {
          return state;
        }
        return {
          party: {
            ...state.party,
            unlockedAgents: [...state.party.unlockedAgents, agentId],
            activeAgent: state.party.activeAgent || agentId,
          },
        };
      }),
      
      setActiveAgent: (agentId) => set((state) => ({
        party: {
          ...state.party,
          activeAgent: agentId,
        },
      })),
      
      addAgentXP: (agentId, amount) => set((state) => ({
        party: {
          ...state.party,
          agentXP: {
            ...state.party.agentXP,
            [agentId]: (state.party.agentXP[agentId] || 0) + amount,
          },
        },
      })),
      
      // Quest actions
      setCurrentQuest: (questId) => set((state) => {
        const previousQuestId = state.quests.current;
        const newProgress = { ...state.quests.progress };

        // Reset progress of the previous active quest (as if never started)
        if (previousQuestId && previousQuestId !== questId && !state.quests.completed.includes(previousQuestId)) {
          delete newProgress[previousQuestId];
        }

        return {
          quests: {
            ...state.quests,
            current: questId,
            progress: newProgress,
          },
        };
      }),
      
      setAvailableQuests: (questIds) => set((state) => ({
        quests: {
          ...state.quests,
          available: questIds,
        },
      })),
      
      startQuest: (questId) => set((state) => {
        // Track quest started
        telemetry.trackEvent({
          name: 'QuestStarted',
          properties: {
            questId: questId,
            userId: state.player.name || 'anonymous',
          },
        });

        const previousQuestId = state.quests.current;
        const newProgress = { ...state.quests.progress };

        // Reset progress of the previous active quest (as if never started)
        if (previousQuestId && previousQuestId !== questId && !state.quests.completed.includes(previousQuestId)) {
          delete newProgress[previousQuestId];
        }

        // Set progress for the new quest
        newProgress[questId] = {
          questId,
          startedAt: new Date(),
          objectiveProgress: {},
          attempts: (state.quests.progress[questId]?.attempts || 0) + 1,
        };

        return {
          quests: {
            ...state.quests,
            current: questId,
            progress: newProgress,
          },
        };
      }),
      
      completeQuest: (questId) => set((state) => {
        const newCompleted = state.quests.completed.includes(questId)
          ? state.quests.completed
          : [...state.quests.completed, questId];
        
        // Track quest completion
        const progress = state.quests.progress[questId];
        if (progress) {
          const duration = Date.now() - new Date(progress.startedAt).getTime();
          telemetry.trackEvent({
            name: 'QuestCompleted',
            properties: {
              questId: questId,
              userId: state.player.name || 'anonymous',
            },
            measurements: {
              totalTimeSeconds: Math.floor(duration / 1000),
              totalAttempts: progress.attempts || 1,
            },
          });
        }
        
        return {
          quests: {
            ...state.quests,
            completed: newCompleted,
            current: state.quests.current === questId ? null : state.quests.current,
            progress: {
              ...state.quests.progress,
              [questId]: {
                ...state.quests.progress[questId],
                completedAt: new Date(),
              },
            },
          },
        };
      }),
      
      completeObjective: (questId, objectiveId) => set((state) => {
        // Track objective completion
        telemetry.trackEvent({
          name: 'ObjectiveCompleted',
          properties: {
            questId: questId,
            objectiveId: objectiveId,
            userId: state.player.name || 'anonymous',
          },
        });

        // Also set `current` if it's null — this ensures the server-side
        // questContext.resolveCurrentQuest() can find the quest via the
        // explicit `current` field rather than relying on inference.
        const newCurrent = state.quests.current ?? questId;

        return {
          quests: {
            ...state.quests,
            current: newCurrent,
            progress: {
              ...state.quests.progress,
              [questId]: {
                ...state.quests.progress[questId],
                objectiveProgress: {
                  ...state.quests.progress[questId]?.objectiveProgress,
                  [objectiveId]: true,
                },
              },
            },
          },
        };
      }),
      
      // UI actions
      setScreen: (screen) => set((state) => ({
        ui: {
          ...state.ui,
          currentScreen: screen,
        },
      })),
      
      openDialog: (dialog) => set((state) => ({
        ui: {
          ...state.ui,
          dialogOpen: true,
          currentDialog: dialog,
        },
      })),
      
      closeDialog: () => set((state) => ({
        ui: {
          ...state.ui,
          dialogOpen: false,
          currentDialog: null,
        },
      })),
      
      toggleSidebar: () => set((state) => ({
        ui: {
          ...state.ui,
          sidebarCollapsed: !state.ui.sidebarCollapsed,
        },
      })),
      
      toggleSound: () => set((state) => ({
        ui: {
          ...state.ui,
          soundEnabled: !state.ui.soundEnabled,
        },
      })),
      
      toggleAnimations: () => set((state) => ({
        ui: {
          ...state.ui,
          animationsEnabled: !state.ui.animationsEnabled,
        },
      })),
      
      toggleQuestDetailPin: () => set((state) => ({
        ui: {
          ...state.ui,
          questDetailPinned: !state.ui.questDetailPinned,
        },
      })),

      setQuestPanelOpen: (open) => set((state) => ({
        ui: {
          ...state.ui,
          questPanelOpen: open,
        },
      })),
      
      setAgentNotification: (agentId, hasNotification) => set((state) => ({
        ui: {
          ...state.ui,
          agentNotifications: {
            ...state.ui.agentNotifications,
            [agentId]: hasNotification,
          },
        },
      })),
      
      clearAgentNotification: (agentId) => set((state) => ({
        ui: {
          ...state.ui,
          agentNotifications: {
            ...state.ui.agentNotifications,
            [agentId]: false,
          },
        },
      })),
      
      // Feedback actions
      markFirstQuestFeedbackShown: () => set((state) => ({
        feedback: {
          ...state.feedback,
          firstQuestFeedbackShown: true,
        },
      })),
      
      markLorekeeperThreeQuestsFeedbackShown: () => set((state) => ({
        feedback: {
          ...state.feedback,
          lorekeeperThreeQuestsFeedbackShown: true,
        },
      })),
      
      // FTUE actions
      markLorekeeperSeen: () => set((state) => ({
        ftue: {
          ...state.ftue,
          hasSeenLorekeeper: true,
        },
      })),
      
      markFirstQuestClicked: () => set((state) => ({
        ftue: {
          ...state.ftue,
          hasClickedFirstQuest: true,
        },
      })),
      
      markFirstQuestStarted: () => set((state) => ({
        ftue: {
          ...state.ftue,
          hasStartedFirstQuest: true,
        },
      })),
      
      markSecondAgentUnlocked: () => set((state) => ({
        ftue: {
          ...state.ftue,
          hasUnlockedSecondAgent: true,
        },
      })),
      
      completeFTUE: () => set((state) => ({
        ftue: {
          ...state.ftue,
          completedFTUE: true,
        },
      })),
      
      // Login tracking actions
      markCopilotLoginChecked: () => set({
        hasCheckedCopilotLogin: true,
      }),
      
      // Reset
      resetProgress: () => {
        // Explicitly clear server-side progress via DELETE endpoint.
        // This bypasses the POST safeguard that blocks empty-state overwrites.
        // Fire-and-forget: the in-memory reset below is immediate.
        fetch('/api/progress', { method: 'DELETE' }).catch((err) =>
          console.error('Failed to reset server-side progress:', err)
        );

        set({
          player: initialPlayerState,
          party: initialPartyState,
          quests: initialQuestState,
          ui: { ...initialUIState, currentScreen: 'intro' },
          feedback: initialFeedbackState,
          ftue: initialFTUEState,
          hasCheckedCopilotLogin: false,
        });
      },
    }),
    {
      name: 'storm-the-keep-progress',
      storage: createJSONStorage(() => createServerStorage()),
      partialize: (state) => ({
        player: state.player,
        party: state.party,
        quests: state.quests,
        feedback: state.feedback,
        ftue: state.ftue,
        hasCheckedCopilotLogin: state.hasCheckedCopilotLogin,
        ui: {
          soundEnabled: state.ui.soundEnabled,
          animationsEnabled: state.ui.animationsEnabled,
          sidebarCollapsed: state.ui.sidebarCollapsed,
          questDetailPinned: state.ui.questDetailPinned,
          agentNotifications: state.ui.agentNotifications,
        },
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<GameStore> | undefined;
        if (!persisted) return currentState;
        return {
          ...currentState,
          ...persisted,
          player: {
            ...currentState.player,
            ...(persisted.player ?? {}),
            learningPath: persisted.player?.learningPath ?? 'guided',
          },
          ftue: {
            ...currentState.ftue,
            ...(persisted.ftue ?? {}),
          },
          ui: {
            ...currentState.ui,
            ...(persisted.ui ?? {}),
            agentNotifications: {
              ...currentState.ui.agentNotifications,
              ...(persisted.ui?.agentNotifications ?? {}),
            },
          },
          party: {
            ...currentState.party,
            ...(persisted.party ?? {}),
            agentXP: {
              ...currentState.party.agentXP,
              ...(persisted.party?.agentXP ?? {}),
            },
          },
        };
      },
    }
  )
);

// Flush pending saves on page unload via sendBeacon (reliable during unload)
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    const state = useGameStore.getState();
    const partialState = {
      player: state.player,
      party: state.party,
      quests: state.quests,
      feedback: state.feedback,
      ftue: state.ftue,
      hasCheckedCopilotLogin: state.hasCheckedCopilotLogin,
      ui: {
        soundEnabled: state.ui.soundEnabled,
        animationsEnabled: state.ui.animationsEnabled,
        sidebarCollapsed: state.ui.sidebarCollapsed,
        questDetailPinned: state.ui.questDetailPinned,
        agentNotifications: state.ui.agentNotifications,
      },
    };

    navigator.sendBeacon(
      '/api/progress',
      new Blob([JSON.stringify({ state: partialState })], {
        type: 'application/json',
      })
    );
  });
}
