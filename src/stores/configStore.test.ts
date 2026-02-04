/**
 * Unit tests for configStore
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useConfigStore, defaultConfig } from './configStore';
import type { StormTheKeepConfig } from '@/types/config';
import type { Quest } from '@/types/quest';
import { DEFAULT_AGENTS } from '@/types/agent';

// Helper to reset store state
const resetStore = () => {
  useConfigStore.setState({
    config: null,
    quests: [],
    agents: DEFAULT_AGENTS,
    isLoaded: false,
    isLoading: false,
    error: null,
  });
};

// Helper to create a minimal valid quest for testing
const createTestQuest = (overrides: Partial<Quest> & { id: string; agent: Quest['agent'] }): Quest => ({
  title: 'Test Quest',
  description: 'A test quest',
  order: 1,
  objectives: [],
  xpReward: 100,
  verification: {
    type: 'manual',
    config: { confirmationText: 'Done?' },
  },
  completionMessage: 'Quest complete!',
  ...overrides,
});

describe('configStore', () => {
  beforeEach(() => {
    resetStore();
  });

  describe('initial state', () => {
    it('should start with null config', () => {
      const { config } = useConfigStore.getState();
      expect(config).toBeNull();
    });

    it('should start with empty quests array', () => {
      const { quests } = useConfigStore.getState();
      expect(quests).toEqual([]);
    });

    it('should start with default agents', () => {
      const { agents } = useConfigStore.getState();
      expect(agents).toEqual(DEFAULT_AGENTS);
    });

    it('should start with isLoaded false', () => {
      const { isLoaded } = useConfigStore.getState();
      expect(isLoaded).toBe(false);
    });

    it('should start with isLoading false', () => {
      const { isLoading } = useConfigStore.getState();
      expect(isLoading).toBe(false);
    });

    it('should start with null error', () => {
      const { error } = useConfigStore.getState();
      expect(error).toBeNull();
    });
  });

  describe('setConfig', () => {
    it('should set the configuration', () => {
      const store = useConfigStore.getState();
      const testConfig: StormTheKeepConfig = {
        repo: {
          name: 'Test Repo',
          description: 'A test repository',
          welcomeMessage: 'Welcome!',
          techStack: ['TypeScript', 'React'],
        },
        progression: {
          questsPerAgent: 3,
          allowSkip: true,
          showLockedQuests: false,
        },
        aiIntegration: {
          provider: 'none',
        },
      };

      store.setConfig(testConfig);

      const { config } = useConfigStore.getState();
      expect(config).toEqual(testConfig);
    });
  });

  describe('setQuests', () => {
    it('should set quests array', () => {
      const store = useConfigStore.getState();
      const testQuests: Quest[] = [
        createTestQuest({ id: 'quest-1', title: 'First Quest', agent: 'lorekeeper' }),
        createTestQuest({ id: 'quest-2', title: 'Second Quest', agent: 'blacksmith', order: 2, xpReward: 150 }),
      ];

      store.setQuests(testQuests);

      const { quests } = useConfigStore.getState();
      expect(quests).toEqual(testQuests);
      expect(quests).toHaveLength(2);
    });
  });

  describe('setAgents', () => {
    it('should set custom agents', () => {
      const store = useConfigStore.getState();
      const customAgents = {
        ...DEFAULT_AGENTS,
        lorekeeper: {
          ...DEFAULT_AGENTS.lorekeeper,
          name: 'Custom Lorekeeper',
        },
      };

      store.setAgents(customAgents);

      const { agents } = useConfigStore.getState();
      expect(agents.lorekeeper.name).toBe('Custom Lorekeeper');
    });
  });

  describe('setLoading', () => {
    it('should set loading state', () => {
      const store = useConfigStore.getState();
      
      store.setLoading(true);
      expect(useConfigStore.getState().isLoading).toBe(true);
      
      store.setLoading(false);
      expect(useConfigStore.getState().isLoading).toBe(false);
    });
  });

  describe('setError', () => {
    it('should set error message', () => {
      const store = useConfigStore.getState();
      
      store.setError('Configuration failed to load');
      expect(useConfigStore.getState().error).toBe('Configuration failed to load');
    });

    it('should clear error with null', () => {
      const store = useConfigStore.getState();
      
      store.setError('Some error');
      store.setError(null);
      expect(useConfigStore.getState().error).toBeNull();
    });
  });

  describe('setLoaded', () => {
    it('should set loaded state', () => {
      const store = useConfigStore.getState();
      
      store.setLoaded(true);
      expect(useConfigStore.getState().isLoaded).toBe(true);
      
      store.setLoaded(false);
      expect(useConfigStore.getState().isLoaded).toBe(false);
    });
  });

  describe('getQuestsByAgent', () => {
    beforeEach(() => {
      const store = useConfigStore.getState();
      store.setQuests([
        createTestQuest({ id: 'lore-1', title: 'Lore Quest 1', agent: 'lorekeeper', order: 2 }),
        createTestQuest({ id: 'lore-2', title: 'Lore Quest 2', agent: 'lorekeeper', order: 1 }),
        createTestQuest({ id: 'smith-1', title: 'Smith Quest 1', agent: 'blacksmith', order: 1 }),
        createTestQuest({ id: 'lore-3', title: 'Lore Quest 3', agent: 'lorekeeper', order: 3 }),
      ]);
    });

    it('should return quests filtered by agent', () => {
      const store = useConfigStore.getState();
      const lorekeeperQuests = store.getQuestsByAgent('lorekeeper');
      
      expect(lorekeeperQuests).toHaveLength(3);
      expect(lorekeeperQuests.every(q => q.agent === 'lorekeeper')).toBe(true);
    });

    it('should return quests sorted by order', () => {
      const store = useConfigStore.getState();
      const lorekeeperQuests = store.getQuestsByAgent('lorekeeper');
      
      expect(lorekeeperQuests[0].id).toBe('lore-2'); // order: 1
      expect(lorekeeperQuests[1].id).toBe('lore-1'); // order: 2
      expect(lorekeeperQuests[2].id).toBe('lore-3'); // order: 3
    });

    it('should return empty array for agent with no quests', () => {
      const store = useConfigStore.getState();
      const wizardQuests = store.getQuestsByAgent('wizard');
      
      expect(wizardQuests).toEqual([]);
    });
  });

  describe('getQuestById', () => {
    beforeEach(() => {
      const store = useConfigStore.getState();
      store.setQuests([
        createTestQuest({ id: 'quest-1', title: 'Quest One', agent: 'lorekeeper' }),
        createTestQuest({ id: 'quest-2', title: 'Quest Two', agent: 'blacksmith' }),
      ]);
    });

    it('should return quest by ID', () => {
      const store = useConfigStore.getState();
      const quest = store.getQuestById('quest-1');
      
      expect(quest).toBeDefined();
      expect(quest?.id).toBe('quest-1');
      expect(quest?.title).toBe('Quest One');
    });

    it('should return undefined for non-existent ID', () => {
      const store = useConfigStore.getState();
      const quest = store.getQuestById('non-existent');
      
      expect(quest).toBeUndefined();
    });
  });

  describe('getAgent', () => {
    it('should return agent by ID', () => {
      const store = useConfigStore.getState();
      const agent = store.getAgent('lorekeeper');
      
      expect(agent).toBeDefined();
      expect(agent.id).toBe('lorekeeper');
      expect(agent.name).toBe('The Lorekeeper');
    });

    it('should return default agents', () => {
      const store = useConfigStore.getState();
      
      expect(store.getAgent('lorekeeper')).toBeDefined();
      expect(store.getAgent('blacksmith')).toBeDefined();
      expect(store.getAgent('boredguy')).toBeDefined();
      expect(store.getAgent('protege')).toBeDefined();
      expect(store.getAgent('wizard')).toBeDefined();
    });
  });

  describe('defaultConfig', () => {
    it('should provide fallback configuration', () => {
      expect(defaultConfig).toBeDefined();
      expect(defaultConfig.repo.name).toBe('Unknown Repository');
      expect(defaultConfig.progression.questsPerAgent).toBe(5);
      expect(defaultConfig.aiIntegration?.provider).toBe('none');
    });
  });
});
