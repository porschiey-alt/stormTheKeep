import { useEffect, useState } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { useConfigStore } from '@/stores/configStore';

export interface FeedbackPrompt {
  context: 'quest' | 'agent';
  contextId: string;
  contextName: string;
  promptText: string;
}

export function useFeedbackPrompts() {
  const [pendingFeedback, setPendingFeedback] = useState<FeedbackPrompt | null>(null);
  
  const { 
    quests: questState,
    feedback: feedbackState,
    markFirstQuestFeedbackShown,
    markLorekeeperThreeQuestsFeedbackShown,
  } = useGameStore();
  
  const {
    getQuestById,
    getQuestsByAgent,
    getAgent,
  } = useConfigStore();

  // Check if we should show feedback after first quest
  useEffect(() => {
    if (feedbackState.firstQuestFeedbackShown) return;
    if (questState.completed.length !== 1) return;
    
    // Get the first completed quest
    const firstQuestId = questState.completed[0];
    const quest = getQuestById(firstQuestId);
    if (!quest) return;

    // Show feedback prompt for the first quest
    setPendingFeedback({
      context: 'quest',
      contextId: firstQuestId,
      contextName: quest.title,
      promptText: 'How was your first quest?',
    });
    
    markFirstQuestFeedbackShown();
  }, [questState.completed, feedbackState.firstQuestFeedbackShown, getQuestById, markFirstQuestFeedbackShown]);

  // Check if we should show feedback after 3 lorekeeper quests
  useEffect(() => {
    if (feedbackState.lorekeeperThreeQuestsFeedbackShown) return;
    
    const lorekeeperQuests = getQuestsByAgent('lorekeeper');
    if (!lorekeeperQuests || lorekeeperQuests.length === 0) return;
    
    const completedLorekeeperQuests = lorekeeperQuests.filter(q => 
      questState.completed.includes(q.id)
    );
    
    if (completedLorekeeperQuests.length !== 3) return;
    
    // Show feedback prompt for the lorekeeper agent
    const agent = getAgent('lorekeeper');
    if (!agent) return;

    setPendingFeedback({
      context: 'agent',
      contextId: 'lorekeeper',
      contextName: agent.name,
      promptText: `How has ${agent.name} been as your guide?`,
    });
    
    markLorekeeperThreeQuestsFeedbackShown();
  }, [
    questState.completed, 
    feedbackState.lorekeeperThreeQuestsFeedbackShown, 
    getQuestsByAgent, 
    getAgent, 
    markLorekeeperThreeQuestsFeedbackShown
  ]);

  const clearPendingFeedback = () => {
    setPendingFeedback(null);
  };

  return {
    pendingFeedback,
    clearPendingFeedback,
  };
}
