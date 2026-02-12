import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ThumbsUp, ThumbsDown, X, Sparkles } from 'lucide-react';
import { telemetry } from '@/services/telemetry';
import { useGameStore } from '@/stores/gameStore';

interface FeedbackModalProps {
  context: 'quest' | 'agent' | 'feature';
  contextId: string;
  contextName: string;
  promptText?: string;
  onClose: () => void;
  onFeedbackSubmitted?: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  context,
  contextId,
  contextName,
  promptText = 'How was your experience?',
  onClose,
  onFeedbackSubmitted,
}) => {
  const [feedback, setFeedback] = useState<'positive' | 'negative' | null>(null);
  const [showTextInput, setShowTextInput] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [showThankYou, setShowThankYou] = useState(false);
  const player = useGameStore((state) => state.player);

  const handleFeedback = (type: 'positive' | 'negative') => {
    setFeedback(type);
    
    telemetry.trackEvent({
      name: 'FeedbackSubmitted',
      properties: {
        feedbackType: type,
        context,
        contextId,
        contextName,
        userId: player.name || 'anonymous',
        source: 'modal-prompt',
      },
    });

    // Show text input for negative feedback
    if (type === 'negative') {
      setShowTextInput(true);
    } else {
      // Show thank you screen for positive feedback
      setShowThankYou(true);
      onFeedbackSubmitted?.();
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
          source: 'modal-prompt',
        },
      });
    }

    setShowTextInput(false);
    setFeedbackText('');
    setShowThankYou(true);
    onFeedbackSubmitted?.();
  };

  const skipTextFeedback = () => {
    setShowTextInput(false);
    setShowThankYou(true);
    onFeedbackSubmitted?.();
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fantasy-panel rounded-xl p-6 max-w-md w-full mx-4 relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 text-parchment-500 hover:text-parchment-300 transition-colors"
          >
            <X size={20} />
          </button>

          {!showThankYou && !showTextInput && (
            <>
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-arcane-400 to-arcane-600 flex items-center justify-center">
                  <Sparkles className="text-white" size={32} />
                </div>
              </div>
              
              <h3 className="font-medieval text-2xl text-arcane-400 mb-3 text-center">
                {promptText}
              </h3>
              <p className="text-sm text-parchment-400 mb-6 text-center">
                Your feedback helps us make Storm the Keep better!
              </p>

              <div className="flex justify-center gap-4 mb-4">
                <button
                  onClick={() => handleFeedback('positive')}
                  className="flex flex-col items-center gap-2 p-4 rounded-lg bg-stone-800/50 hover:bg-green-900/30 hover:border-green-700/50 border border-stone-600/50 transition-all group"
                >
                  <ThumbsUp size={32} className="text-parchment-400 group-hover:text-green-400 transition-colors" />
                  <span className="text-sm text-parchment-400 group-hover:text-green-400 transition-colors">Great!</span>
                </button>
                <button
                  onClick={() => handleFeedback('negative')}
                  className="flex flex-col items-center gap-2 p-4 rounded-lg bg-stone-800/50 hover:bg-red-900/30 hover:border-red-700/50 border border-stone-600/50 transition-all group"
                >
                  <ThumbsDown size={32} className="text-parchment-400 group-hover:text-red-400 transition-colors" />
                  <span className="text-sm text-parchment-400 group-hover:text-red-400 transition-colors">Needs work</span>
                </button>
              </div>

              <button
                onClick={handleClose}
                className="w-full text-sm text-parchment-500 hover:text-parchment-300 transition-colors"
              >
                Skip for now
              </button>
            </>
          )}

          {showTextInput && !showThankYou && (
            <>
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
                  onClick={skipTextFeedback}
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
            </>
          )}

          {showThankYou && (
            <>
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center animate-pulse-glow">
                  <span className="text-3xl">✨</span>
                </div>
              </div>
              
              <h3 className="font-medieval text-2xl text-arcane-400 mb-3 text-center">
                Thank you!
              </h3>
              <p className="text-sm text-parchment-300 mb-4 text-center">
                Your feedback helps us improve Storm the Keep.
              </p>
              
              <div className="bg-stone-800/50 border border-arcane-500/30 rounded-lg p-4 mb-6">
                <p className="text-sm text-parchment-400 text-center mb-2">
                  💡 <span className="text-arcane-400 font-semibold">Tip:</span> You can always give feedback
                </p>
                <ul className="text-xs text-parchment-500 space-y-1">
                  <li>• At the top of any quest panel</li>
                  <li>• On the agent profile pages</li>
                  <li>• In the settings menu</li>
                </ul>
              </div>

              <button
                onClick={handleClose}
                className="fantasy-button-arcane w-full"
              >
                Continue
              </button>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
