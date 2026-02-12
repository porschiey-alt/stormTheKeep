/**
 * Unit tests for useQuest hook - focused on quest refactor changes
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useQuest } from './useQuest';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';
import type { Quest } from '@/types/quest';

// Mock the stores
vi.mock('@/stores/gameStore', () => ({
  useGameStore: vi.fn(),
}));

vi.mock('@/stores/configStore', () => ({
  useConfigStore: vi.fn(),
}));

// Mock fetch for verification API
global.fetch = vi.fn();

describe('useQuest - Quest Refactor', () => {
  const mockQuests: Quest[] = [
    {
      id: 'lorekeeper-01',
      title: 'Quest 1',
      description: 'First quest',
      agent: 'lorekeeper',
      order: 1,
      objectives: [],
      verification: { type: 'manual', config: { confirmationText: 'Done' } },
      completionMessage: 'Complete!',
      xpReward: 100,
    },
    {
      id: 'lorekeeper-02',
      title: 'Quest 2',
      description: 'Second quest',
      agent: 'lorekeeper',
      order: 2,
      objectives: [],
      verification: { type: 'manual', config: { confirmationText: 'Done' } },
      completionMessage: 'Complete!',
      xpReward: 100,
    },
    {
      id: 'lorekeeper-03',
      title: 'Quest 3',
      description: 'Third quest',
      agent: 'lorekeeper',
      order: 3,
      objectives: [],
      verification: { type: 'manual', config: { confirmationText: 'Done' } },
      completionMessage: 'Complete!',
      xpReward: 100,
    },
    {
      id: 'lorekeeper-04',
      title: 'Quest 4',
      description: 'Fourth quest',
      agent: 'lorekeeper',
      order: 4,
      objectives: [],
      verification: { type: 'manual', config: { confirmationText: 'Done' } },
      completionMessage: 'Complete!',
      xpReward: 100,
    },
  ];

  const mockGameStore = {
    quests: {
      available: [] as string[],
      completed: [] as string[],
      current: null as string | null,
      progress: {} as Record<string, unknown>,
    },
    party: {
      unlockedAgents: ['lorekeeper'],
      activeAgent: 'lorekeeper',
      agentXP: {},
    },
    startQuest: vi.fn(),
    completeQuest: vi.fn(),
    completeObjective: vi.fn(),
    setCurrentQuest: vi.fn(),
    addXP: vi.fn(),
    addAgentXP: vi.fn(),
    unlockAgent: vi.fn(),
    openDialog: vi.fn(),
  };

  const mockConfigStore = {
    quests: mockQuests,
    getQuestById: (id: string) => mockQuests.find((q) => q.id === id) || null,
    getQuestsByAgent: (agentId: string) => mockQuests.filter((q) => q.agent === agentId),
    getAgent: vi.fn().mockReturnValue({ unlockMessage: 'Welcome!' }),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGameStore).mockReturnValue(mockGameStore as any);
    vi.mocked(useConfigStore).mockReturnValue(mockConfigStore as any);
  });

  describe('isQuestAvailable - Any Order Quest Selection', () => {
    it('should allow any quest for an unlocked agent (not just sequential)', () => {
      // Even though no quests are completed, all quests should be available
      mockGameStore.quests.completed = [];
      
      const { result } = renderHook(() => useQuest());

      // All quests should be available, regardless of order
      expect(result.current.isQuestAvailable('lorekeeper-01')).toBe(true);
      expect(result.current.isQuestAvailable('lorekeeper-02')).toBe(true);
      expect(result.current.isQuestAvailable('lorekeeper-03')).toBe(true);
      expect(result.current.isQuestAvailable('lorekeeper-04')).toBe(true);
    });

    it('should allow starting later quests even when earlier ones are not complete', () => {
      // Complete quest 2 and 4, but not 1 and 3
      mockGameStore.quests.completed = ['lorekeeper-02', 'lorekeeper-04'];
      
      const { result } = renderHook(() => useQuest());

      // Quest 1 and 3 should still be available even though they come before completed quests
      expect(result.current.isQuestAvailable('lorekeeper-01')).toBe(true);
      expect(result.current.isQuestAvailable('lorekeeper-03')).toBe(true);
    });

    it('should not allow quests for locked agents', () => {
      mockGameStore.party.unlockedAgents = ['lorekeeper'];
      
      // Add a quest for a different agent
      const blacksmithQuest: Quest = {
        id: 'blacksmith-01',
        title: 'Blacksmith Quest',
        description: 'Forge something',
        agent: 'blacksmith',
        order: 1,
        objectives: [],
        verification: { type: 'manual', config: { confirmationText: 'Done' } },
        completionMessage: 'Complete!',
        xpReward: 100,
      };
      mockConfigStore.quests = [...mockQuests, blacksmithQuest];
      mockConfigStore.getQuestById = (id: string) => 
        [...mockQuests, blacksmithQuest].find((q) => q.id === id) || null;
      
      const { result } = renderHook(() => useQuest());

      // Blacksmith quest should not be available
      expect(result.current.isQuestAvailable('blacksmith-01')).toBe(false);
    });
  });

  describe('checkAgentUnlock - 75% Threshold', () => {
    it('should unlock next agent when 75% of quests are complete (3 out of 4)', () => {
      mockGameStore.party.unlockedAgents = ['lorekeeper'];
      mockGameStore.quests.completed = ['lorekeeper-01', 'lorekeeper-02', 'lorekeeper-03'];
      
      const { result } = renderHook(() => useQuest());
      
      // Manually trigger unlock check (simulating completing the 3rd quest)
      // @ts-expect-error - accessing private method for testing
      result.current.checkAgentUnlock?.('lorekeeper', 'lorekeeper-03');

      // Should unlock next agent (blacksmith) since 3/4 = 75%
      expect(mockGameStore.unlockAgent).toHaveBeenCalledWith('blacksmith');
    });

    it('should not unlock next agent when only 50% of quests are complete (2 out of 4)', () => {
      mockGameStore.party.unlockedAgents = ['lorekeeper'];
      mockGameStore.quests.completed = ['lorekeeper-01', 'lorekeeper-02'];
      
      const { result } = renderHook(() => useQuest());
      
      // @ts-expect-error - accessing private method for testing
      result.current.checkAgentUnlock?.('lorekeeper', 'lorekeeper-02');

      // Should NOT unlock next agent since 2/4 = 50% < 75%
      expect(mockGameStore.unlockAgent).not.toHaveBeenCalled();
    });

    it('should calculate 75% threshold correctly for different quest counts', () => {
      // Test with 3 quests (75% = Math.ceil(3 * 0.75) = 3)
      const threeQuests = mockQuests.slice(0, 3);
      mockConfigStore.quests = threeQuests;
      mockConfigStore.getQuestsByAgent = () => threeQuests;
      mockGameStore.quests.completed = ['lorekeeper-01', 'lorekeeper-02', 'lorekeeper-03'];
      
      const { result } = renderHook(() => useQuest());
      
      // @ts-expect-error - accessing private method for testing
      result.current.checkAgentUnlock?.('lorekeeper', 'lorekeeper-03');

      // With 3 quests, need all 3 complete (75% rounds up to 3)
      expect(mockGameStore.unlockAgent).toHaveBeenCalled();
    });

    it('should calculate 75% threshold for 8 quests correctly', () => {
      // Create 8 quests
      const eightQuests: Quest[] = Array.from({ length: 8 }, (_, i) => ({
        id: `lorekeeper-${String(i + 1).padStart(2, '0')}`,
        title: `Quest ${i + 1}`,
        description: `Quest ${i + 1}`,
        agent: 'lorekeeper' as const,
        order: i + 1,
        objectives: [],
        verification: { type: 'manual' as const, config: { confirmationText: 'Done' } },
        completionMessage: 'Complete!',
        xpReward: 100,
      }));
      
      mockConfigStore.quests = eightQuests;
      mockConfigStore.getQuestsByAgent = () => eightQuests;
      
      // Test with 6 quests complete (75% of 8 = Math.ceil(8 * 0.75) = 6)
      mockGameStore.quests.completed = eightQuests.slice(0, 6).map(q => q.id);
      
      const { result } = renderHook(() => useQuest());
      
      // @ts-expect-error - accessing private method for testing
      result.current.checkAgentUnlock?.('lorekeeper', 'lorekeeper-06');

      // With 6 out of 8 (75%), should unlock
      expect(mockGameStore.unlockAgent).toHaveBeenCalledWith('blacksmith');
    });
  });

  describe('getAgentProgress', () => {
    it('should correctly calculate progress percentage', () => {
      // Reset the quests to the original 4
      mockConfigStore.quests = mockQuests;
      mockConfigStore.getQuestsByAgent = (agentId: string) => mockQuests.filter((q) => q.agent === agentId);
      mockGameStore.quests.completed = ['lorekeeper-01', 'lorekeeper-02'];
      
      const { result } = renderHook(() => useQuest());
      
      const progress = result.current.getAgentProgress('lorekeeper');
      
      expect(progress.completed).toBe(2);
      expect(progress.total).toBe(4);
      expect(progress.percentage).toBe(50);
    });

    it('should show 75% progress when 3 out of 4 quests are complete', () => {
      // Reset the quests to the original 4
      mockConfigStore.quests = mockQuests;
      mockConfigStore.getQuestsByAgent = (agentId: string) => mockQuests.filter((q) => q.agent === agentId);
      mockGameStore.quests.completed = ['lorekeeper-01', 'lorekeeper-02', 'lorekeeper-03'];
      
      const { result } = renderHook(() => useQuest());
      
      const progress = result.current.getAgentProgress('lorekeeper');
      
      expect(progress.completed).toBe(3);
      expect(progress.total).toBe(4);
      expect(progress.percentage).toBe(75);
    });
  });
});
