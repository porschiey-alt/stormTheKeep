import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { telemetry } from '@/services/telemetry';
import { useGameStore } from '@/stores/gameStore';

interface FeedbackButtonProps {
  context: 'quest' | 'agent' | 'feature';
  contextId: string; // questId, agentId, or featureName
  contextName?: string;
  label?: string;
}

export const FeedbackButton: React.FC<FeedbackButtonProps> = ({
  context,
  contextId,
  contextName,
  label = 'Was this helpful?'
}) => {
  const [feedback, setFeedback] = useState<'positive' | 'negative' | null>(null);
  const [showTextInput, setShowTextInput] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const player = useGameStore((state) => state.player);

  const handleFeedback = (type: 'positive' | 'negative') => {
    setFeedback(type);
    
    telemetry.trackEvent({
      name: 'FeedbackSubmitted',
      properties: {
        feedbackType: type,
        context,
        contextId,
        contextName: contextName || contextId,
        userId: player.name || 'anonymous',
      },
    });

    // Show text input for negative feedback
    if (type === 'negative') {
      setShowTextInput(true);
    }
  };

  const submitTextFeedback = () => {
    if (feedbackText.trim()) {
      telemetry.trackEvent({
        name: 'FeedbackTextSubmitted',
        properties: {
          feedbackType: feedback!,
          context,
          contextId,
          feedbackText: feedbackText.trim(),
          userId: player.name || 'anonymous',
        },
      });
    }

    setShowTextInput(false);
    setFeedbackText('');
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-parchment-500">{label}</span>
      <button
        onClick={() => handleFeedback('positive')}
        className={`p-2 rounded transition-colors ${
          feedback === 'positive' 
            ? 'bg-green-900/40 text-green-400 border border-green-700/50' 
            : 'hover:bg-stone-700/50 text-parchment-500 hover:text-parchment-300'
        }`}
        aria-label="Thumbs up"
        disabled={feedback !== null}
      >
        <ThumbsUp size={18} />
      </button>
      <button
        onClick={() => handleFeedback('negative')}
        className={`p-2 rounded transition-colors ${
          feedback === 'negative' 
            ? 'bg-red-900/40 text-red-400 border border-red-700/50' 
            : 'hover:bg-stone-700/50 text-parchment-500 hover:text-parchment-300'
        }`}
        aria-label="Thumbs down"
        disabled={feedback !== null}
      >
        <ThumbsDown size={18} />
      </button>

      {showTextInput && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="fantasy-panel rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="font-medieval text-lg text-arcane-400 mb-4">Tell us more</h3>
            <p className="text-sm text-parchment-500 mb-4">
              Help us improve by sharing what went wrong or what could be better.
            </p>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Your feedback..."
              className="w-full border border-stone-600/50 rounded-md p-3 mb-4 min-h-[100px] bg-stone-800/50 text-parchment-200 placeholder:text-parchment-600 focus:outline-none focus:border-arcane-500/50 focus:ring-1 focus:ring-arcane-500/30"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowTextInput(false);
                  setFeedbackText('');
                }}
                className="px-4 py-2 bg-stone-700/50 border border-stone-600/50 rounded-md text-parchment-400 hover:bg-stone-700 hover:text-parchment-200 transition-colors"
              >
                Skip
              </button>
              <button
                onClick={submitTextFeedback}
                className="fantasy-button-arcane px-4 py-2"
              >
                Submit Feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
