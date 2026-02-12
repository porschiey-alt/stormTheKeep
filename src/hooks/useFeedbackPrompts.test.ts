import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useFeedbackPrompts } from './useFeedbackPrompts';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';

// Mock the stores
vi.mock('@/stores/gameStore');
vi.mock('@/stores/configStore');

describe('useFeedbackPrompts', () => {
  const mockMarkFirstQuestFeedbackShown = vi.fn();
  const mockMarkLorekeeperThreeQuestsFeedbackShown = vi.fn();
  const mockGetQuestById = vi.fn();
  const mockGetQuestsByAgent = vi.fn();
  const mockGetAgent = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default mocks
    (useGameStore as any).mockReturnValue({
      quests: {
        completed: [],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: false,
        lorekeeperThreeQuestsFeedbackShown: false,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    (useConfigStore as any).mockReturnValue({
      getQuestById: mockGetQuestById,
      getQuestsByAgent: mockGetQuestsByAgent.mockReturnValue([]),
      getAgent: mockGetAgent,
    });
  });

  it('should not show feedback prompt when no quests are completed', () => {
    const { result } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).toBeNull();
    expect(mockMarkFirstQuestFeedbackShown).not.toHaveBeenCalled();
  });

  it('should show feedback prompt after first quest completion', () => {
    mockGetQuestById.mockReturnValue({
      id: 'quest-1',
      title: 'First Quest',
      agent: 'lorekeeper',
    });

    (useGameStore as any).mockReturnValue({
      quests: {
        completed: ['quest-1'],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: false,
        lorekeeperThreeQuestsFeedbackShown: false,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    const { result } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).toEqual({
      context: 'quest',
      contextId: 'quest-1',
      contextName: 'First Quest',
      promptText: 'How was your first quest?',
    });
    expect(mockMarkFirstQuestFeedbackShown).toHaveBeenCalled();
  });

  it('should not show first quest feedback if already shown', () => {
    (useGameStore as any).mockReturnValue({
      quests: {
        completed: ['quest-1'],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: true,
        lorekeeperThreeQuestsFeedbackShown: false,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    const { result } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).toBeNull();
    expect(mockMarkFirstQuestFeedbackShown).not.toHaveBeenCalled();
  });

  it('should show agent feedback after completing 3 lorekeeper quests', () => {
    const lorekeeperQuests = [
      { id: 'lorekeeper-1', agent: 'lorekeeper', title: 'Quest 1' },
      { id: 'lorekeeper-2', agent: 'lorekeeper', title: 'Quest 2' },
      { id: 'lorekeeper-3', agent: 'lorekeeper', title: 'Quest 3' },
      { id: 'lorekeeper-4', agent: 'lorekeeper', title: 'Quest 4' },
    ];

    mockGetQuestsByAgent.mockReturnValue(lorekeeperQuests);
    mockGetAgent.mockReturnValue({
      id: 'lorekeeper',
      name: 'The Lorekeeper',
    });

    (useGameStore as any).mockReturnValue({
      quests: {
        completed: ['lorekeeper-1', 'lorekeeper-2', 'lorekeeper-3'],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: true,
        lorekeeperThreeQuestsFeedbackShown: false,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    const { result } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).toEqual({
      context: 'agent',
      contextId: 'lorekeeper',
      contextName: 'The Lorekeeper',
      promptText: 'How has The Lorekeeper been as your guide?',
    });
    expect(mockMarkLorekeeperThreeQuestsFeedbackShown).toHaveBeenCalled();
  });

  it('should not show agent feedback if already shown', () => {
    const lorekeeperQuests = [
      { id: 'lorekeeper-1', agent: 'lorekeeper' },
      { id: 'lorekeeper-2', agent: 'lorekeeper' },
      { id: 'lorekeeper-3', agent: 'lorekeeper' },
    ];

    mockGetQuestsByAgent.mockReturnValue(lorekeeperQuests);

    (useGameStore as any).mockReturnValue({
      quests: {
        completed: ['lorekeeper-1', 'lorekeeper-2', 'lorekeeper-3'],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: true,
        lorekeeperThreeQuestsFeedbackShown: true,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    const { result } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).toBeNull();
    expect(mockMarkLorekeeperThreeQuestsFeedbackShown).not.toHaveBeenCalled();
  });

  it('should clear pending feedback when clearPendingFeedback is called', () => {
    mockGetQuestById.mockReturnValue({
      id: 'quest-1',
      title: 'First Quest',
    });

    (useGameStore as any).mockReturnValue({
      quests: {
        completed: ['quest-1'],
        available: [],
        current: null,
        progress: {},
      },
      feedback: {
        firstQuestFeedbackShown: false,
        lorekeeperThreeQuestsFeedbackShown: false,
      },
      markFirstQuestFeedbackShown: mockMarkFirstQuestFeedbackShown,
      markLorekeeperThreeQuestsFeedbackShown: mockMarkLorekeeperThreeQuestsFeedbackShown,
    });

    const { result, rerender } = renderHook(() => useFeedbackPrompts());
    
    expect(result.current.pendingFeedback).not.toBeNull();
    
    // Clear the feedback
    result.current.clearPendingFeedback();
    
    // Re-render to get updated state
    rerender();
    
    expect(result.current.pendingFeedback).toBeNull();
  });
});
