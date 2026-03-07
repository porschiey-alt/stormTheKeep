/**
 * Unit tests for gameStore
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from './gameStore';

// Helper to reset store state
const resetStore = () => {
  useGameStore.setState({
    player: {
      name: '',
      createdAt: '',
      totalXP: 0,
      level: 1,
      learningPath: 'guided',
    },
    party: {
      unlockedAgents: [],
      activeAgent: null,
      agentXP: {
        lorekeeper: 0,
        blacksmith: 0,
        boredguy: 0,
        protege: 0,
        wizard: 0,
      },
    },
    quests: {
      available: [],
      completed: [],
      current: null,
      progress: {},
    },
    ui: {
      currentScreen: 'intro',
      dialogOpen: false,
      currentDialog: null,
      sidebarCollapsed: false,
      soundEnabled: true,
      animationsEnabled: true,
      questDetailPinned: false,
      questPanelOpen: false,
      agentNotifications: {
        lorekeeper: false,
        blacksmith: false,
        boredguy: false,
        protege: false,
        wizard: false,
      },
    },
    hasCheckedCopilotLogin: false,
  });
};

describe('gameStore', () => {
  beforeEach(() => {
    resetStore();
  });

  describe('player actions', () => {
    describe('setPlayerName', () => {
      it('should set player name', () => {
        const store = useGameStore.getState();
        store.setPlayerName('TestPlayer');
        
        const { player } = useGameStore.getState();
        expect(player.name).toBe('TestPlayer');
      });

      it('should set createdAt timestamp on first name set', () => {
        const store = useGameStore.getState();
        store.setPlayerName('TestPlayer');
        
        const { player } = useGameStore.getState();
        expect(player.createdAt).toBeTruthy();
        expect(new Date(player.createdAt).getTime()).not.toBeNaN();
      });

      it('should preserve existing createdAt when updating name', () => {
        const store = useGameStore.getState();
        store.setPlayerName('FirstName');
        
        const { player: firstState } = useGameStore.getState();
        const originalTimestamp = firstState.createdAt;
        
        store.setPlayerName('SecondName');
        
        const { player: secondState } = useGameStore.getState();
        expect(secondState.createdAt).toBe(originalTimestamp);
        expect(secondState.name).toBe('SecondName');
      });
    });

    describe('addXP', () => {
      it('should add XP to player total', () => {
        const store = useGameStore.getState();
        store.addXP(50);
        
        const { player } = useGameStore.getState();
        expect(player.totalXP).toBe(50);
      });

      it('should accumulate XP from multiple calls', () => {
        const store = useGameStore.getState();
        store.addXP(50);
        store.addXP(30);
        store.addXP(20);
        
        const { player } = useGameStore.getState();
        expect(player.totalXP).toBe(100);
      });

      it('should calculate level correctly based on XP', () => {
        const store = useGameStore.getState();
        
        // Level formula: floor(sqrt(xp / 100)) + 1
        // 0 XP = level 1
        expect(useGameStore.getState().player.level).toBe(1);
        
        // 100 XP = floor(sqrt(1)) + 1 = 2
        store.addXP(100);
        expect(useGameStore.getState().player.level).toBe(2);
        
        // 400 XP = floor(sqrt(4)) + 1 = 3
        store.addXP(300);
        expect(useGameStore.getState().player.level).toBe(3);
        
        // 900 XP = floor(sqrt(9)) + 1 = 4
        store.addXP(500);
        expect(useGameStore.getState().player.level).toBe(4);
      });
    });
    describe('setLearningPath', () => {
      it('should set learning path to explorer', () => {
        const store = useGameStore.getState();
        store.setLearningPath('explorer');
        
        const { player } = useGameStore.getState();
        expect(player.learningPath).toBe('explorer');
      });

      it('should set learning path to guided', () => {
        const store = useGameStore.getState();
        store.setLearningPath('explorer');
        store.setLearningPath('guided');
        
        const { player } = useGameStore.getState();
        expect(player.learningPath).toBe('guided');
      });

      it('should default to guided', () => {
        const { player } = useGameStore.getState();
        expect(player.learningPath).toBe('guided');
      });
    });
  });

  describe('party actions', () => {
    describe('unlockAgent', () => {
      it('should add agent to unlockedAgents', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        
        const { party } = useGameStore.getState();
        expect(party.unlockedAgents).toContain('lorekeeper');
      });

      it('should set first unlocked agent as active', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        
        const { party } = useGameStore.getState();
        expect(party.activeAgent).toBe('lorekeeper');
      });

      it('should not change active agent when unlocking additional agents', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        store.unlockAgent('blacksmith');
        
        const { party } = useGameStore.getState();
        expect(party.activeAgent).toBe('lorekeeper');
        expect(party.unlockedAgents).toContain('blacksmith');
      });

      it('should not add duplicate agents', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        store.unlockAgent('lorekeeper');
        
        const { party } = useGameStore.getState();
        expect(party.unlockedAgents.filter(a => a === 'lorekeeper')).toHaveLength(1);
      });
    });

    describe('setActiveAgent', () => {
      it('should set the active agent', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        store.unlockAgent('blacksmith');
        store.setActiveAgent('blacksmith');
        
        const { party } = useGameStore.getState();
        expect(party.activeAgent).toBe('blacksmith');
      });

      it('should allow setting active agent to null', () => {
        const store = useGameStore.getState();
        store.unlockAgent('lorekeeper');
        store.setActiveAgent(null);
        
        const { party } = useGameStore.getState();
        expect(party.activeAgent).toBeNull();
      });
    });

    describe('addAgentXP', () => {
      it('should add XP to specific agent', () => {
        const store = useGameStore.getState();
        store.addAgentXP('lorekeeper', 50);
        
        const { party } = useGameStore.getState();
        expect(party.agentXP.lorekeeper).toBe(50);
      });

      it('should accumulate agent XP', () => {
        const store = useGameStore.getState();
        store.addAgentXP('blacksmith', 30);
        store.addAgentXP('blacksmith', 20);
        
        const { party } = useGameStore.getState();
        expect(party.agentXP.blacksmith).toBe(50);
      });

      it('should track XP independently per agent', () => {
        const store = useGameStore.getState();
        store.addAgentXP('lorekeeper', 100);
        store.addAgentXP('blacksmith', 50);
        
        const { party } = useGameStore.getState();
        expect(party.agentXP.lorekeeper).toBe(100);
        expect(party.agentXP.blacksmith).toBe(50);
        expect(party.agentXP.boredguy).toBe(0);
      });
    });
  });

  describe('quest actions', () => {
    describe('setCurrentQuest', () => {
      it('should set current quest', () => {
        const store = useGameStore.getState();
        store.setCurrentQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.current).toBe('quest-1');
      });

      it('should allow setting current quest to null', () => {
        const store = useGameStore.getState();
        store.setCurrentQuest('quest-1');
        store.setCurrentQuest(null);
        
        const { quests } = useGameStore.getState();
        expect(quests.current).toBeNull();
      });
    });

    describe('setAvailableQuests', () => {
      it('should set available quests', () => {
        const store = useGameStore.getState();
        store.setAvailableQuests(['quest-1', 'quest-2', 'quest-3']);
        
        const { quests } = useGameStore.getState();
        expect(quests.available).toEqual(['quest-1', 'quest-2', 'quest-3']);
      });
    });

    describe('startQuest', () => {
      it('should set quest as current', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.current).toBe('quest-1');
      });

      it('should initialize quest progress', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.progress['quest-1']).toBeDefined();
        expect(quests.progress['quest-1'].questId).toBe('quest-1');
        expect(quests.progress['quest-1'].startedAt).toBeInstanceOf(Date);
        expect(quests.progress['quest-1'].attempts).toBe(1);
      });

      it('should increment attempts on restart', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.startQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.progress['quest-1'].attempts).toBe(2);
      });
    });

    describe('completeQuest', () => {
      it('should add quest to completed list', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.completeQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.completed).toContain('quest-1');
      });

      it('should clear current quest when completed', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.completeQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.current).toBeNull();
      });

      it('should not clear current if completing a different quest', () => {
        const store = useGameStore.getState();
        store.setCurrentQuest('quest-2');
        store.completeQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.current).toBe('quest-2');
      });

      it('should not add duplicate completed quests', () => {
        const store = useGameStore.getState();
        store.completeQuest('quest-1');
        store.completeQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.completed.filter(q => q === 'quest-1')).toHaveLength(1);
      });

      it('should set completedAt timestamp', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.completeQuest('quest-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.progress['quest-1'].completedAt).toBeInstanceOf(Date);
      });
    });

    describe('completeObjective', () => {
      it('should mark objective as completed', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.completeObjective('quest-1', 'obj-1');
        
        const { quests } = useGameStore.getState();
        expect(quests.progress['quest-1'].objectiveProgress['obj-1']).toBe(true);
      });

      it('should track multiple objectives', () => {
        const store = useGameStore.getState();
        store.startQuest('quest-1');
        store.completeObjective('quest-1', 'obj-1');
        store.completeObjective('quest-1', 'obj-2');
        
        const { quests } = useGameStore.getState();
        expect(quests.progress['quest-1'].objectiveProgress['obj-1']).toBe(true);
        expect(quests.progress['quest-1'].objectiveProgress['obj-2']).toBe(true);
      });
    });
  });

  describe('UI actions', () => {
    describe('setScreen', () => {
      it('should change current screen', () => {
        const store = useGameStore.getState();
        store.setScreen('hub');
        
        const { ui } = useGameStore.getState();
        expect(ui.currentScreen).toBe('hub');
      });
    });

    describe('openDialog', () => {
      it('should open dialog with content', () => {
        const store = useGameStore.getState();
        const dialogContent = {
          type: 'info' as const,
          title: 'Test Dialog',
          message: 'Hello World',
        };
        store.openDialog(dialogContent);
        
        const { ui } = useGameStore.getState();
        expect(ui.dialogOpen).toBe(true);
        expect(ui.currentDialog).toEqual(dialogContent);
      });
    });

    describe('closeDialog', () => {
      it('should close dialog and clear content', () => {
        const store = useGameStore.getState();
        store.openDialog({ type: 'info', title: 'Test', message: 'Content' });
        store.closeDialog();
        
        const { ui } = useGameStore.getState();
        expect(ui.dialogOpen).toBe(false);
        expect(ui.currentDialog).toBeNull();
      });
    });

    describe('toggleSidebar', () => {
      it('should toggle sidebar collapsed state', () => {
        const store = useGameStore.getState();
        expect(useGameStore.getState().ui.sidebarCollapsed).toBe(false);
        
        store.toggleSidebar();
        expect(useGameStore.getState().ui.sidebarCollapsed).toBe(true);
        
        store.toggleSidebar();
        expect(useGameStore.getState().ui.sidebarCollapsed).toBe(false);
      });
    });

    describe('toggleSound', () => {
      it('should toggle sound enabled state', () => {
        const store = useGameStore.getState();
        expect(useGameStore.getState().ui.soundEnabled).toBe(true);
        
        store.toggleSound();
        expect(useGameStore.getState().ui.soundEnabled).toBe(false);
        
        store.toggleSound();
        expect(useGameStore.getState().ui.soundEnabled).toBe(true);
      });
    });

    describe('toggleAnimations', () => {
      it('should toggle animations enabled state', () => {
        const store = useGameStore.getState();
        expect(useGameStore.getState().ui.animationsEnabled).toBe(true);
        
        store.toggleAnimations();
        expect(useGameStore.getState().ui.animationsEnabled).toBe(false);
        
        store.toggleAnimations();
        expect(useGameStore.getState().ui.animationsEnabled).toBe(true);
      });
    });
  });

  describe('resetProgress', () => {
    it('should reset all state to initial values', () => {
      const store = useGameStore.getState();
      
      // Make some changes
      store.setPlayerName('TestPlayer');
      store.addXP(500);
      store.setLearningPath('explorer');
      store.unlockAgent('lorekeeper');
      store.unlockAgent('blacksmith');
      store.startQuest('quest-1');
      store.completeQuest('quest-1');
      store.setScreen('hub');
      
      // Reset
      store.resetProgress();
      
      const state = useGameStore.getState();
      expect(state.player.name).toBe('');
      expect(state.player.totalXP).toBe(0);
      expect(state.player.level).toBe(1);
      expect(state.player.learningPath).toBe('guided');
      expect(state.party.unlockedAgents).toEqual([]);
      expect(state.party.activeAgent).toBeNull();
      expect(state.quests.completed).toEqual([]);
      expect(state.quests.current).toBeNull();
      expect(state.ui.currentScreen).toBe('intro');
      expect(state.hasCheckedCopilotLogin).toBe(false);
    });
  });

  describe('login tracking actions', () => {
    describe('markCopilotLoginChecked', () => {
      it('should mark copilot login as checked', () => {
        const store = useGameStore.getState();
        expect(store.hasCheckedCopilotLogin).toBe(false);
        
        store.markCopilotLoginChecked();
        
        const state = useGameStore.getState();
        expect(state.hasCheckedCopilotLogin).toBe(true);
      });

      it('should persist hasCheckedCopilotLogin flag', () => {
        const store = useGameStore.getState();
        store.markCopilotLoginChecked();
        
        // Verify it's in the state
        expect(useGameStore.getState().hasCheckedCopilotLogin).toBe(true);
        
        // Note: Testing actual localStorage persistence would require
        // mocking or integration tests with a real storage backend
      });
    });
  });
});
