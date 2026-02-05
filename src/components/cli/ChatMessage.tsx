import { useState, useEffect, useRef, useMemo, forwardRef } from 'react';
import { motion } from 'framer-motion';
import { markdownToHtml, containsMarkdown } from '@/utils/markdownToHtml';
import type { AgentId } from '@/types/agent';
import type { CLIMessage } from '@/types/cli';

// Agent display config
const AGENT_CONFIG: Record<AgentId, { emoji: string; name: string }> = {
  lorekeeper: { emoji: '📚', name: 'Lorekeeper' },
  blacksmith: { emoji: '🔨', name: 'Blacksmith' },
  boredguy: { emoji: '😴', name: 'Bored Guy' },
  protege: { emoji: '🌟', name: 'Protégé' },
  wizard: { emoji: '🧙', name: 'Wizard' },
};

interface ChatMessageProps {
  message: CLIMessage;
  agentId: AgentId | null;
  isAnimating?: boolean;
  /** For 'thinking' messages: true if this is the most recent one (shows shimmer animation) */
  isLatestThinking?: boolean;
  onAnimationComplete?: () => void;
}

// Time per line for typewriter animation (ms)
const LINE_REVEAL_TIME = 150;
// Character delay for animation
const CHAR_DELAY = 5;

/**
 * ChatMessage - Renders a single message in the chat interface
 * Features:
 * - Rich HTML/markdown rendering
 * - Typewriter animation for agent responses
 * - Different styling for user/agent/system/error messages
 */
export const ChatMessage = forwardRef<HTMLDivElement, ChatMessageProps>(function ChatMessage({
  message,
  agentId,
  isAnimating = false,
  isLatestThinking = false,
  onAnimationComplete,
}, ref) {
  const [displayedContent, setDisplayedContent] = useState('');
  const [isComplete, setIsComplete] = useState(!isAnimating);
  const animationRef = useRef<NodeJS.Timeout | null>(null);
  const abortRef = useRef(false);

  // Convert markdown to HTML
  const htmlContent = useMemo(() => {
    if (containsMarkdown(message.content)) {
      return markdownToHtml(message.content);
    }
    // Escape HTML and convert newlines for plain text
    return message.content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br />');
  }, [message.content]);

  // Typewriter animation effect
  useEffect(() => {
    if (!isAnimating) {
      setDisplayedContent(htmlContent);
      setIsComplete(true);
      return;
    }

    abortRef.current = false;
    setDisplayedContent('');
    setIsComplete(false);

    // For HTML content, we animate by revealing characters
    // but we need to be careful with HTML tags
    const plainContent = message.content;
    let currentIndex = 0;
    const charDelay = Math.min(CHAR_DELAY, LINE_REVEAL_TIME / Math.max(plainContent.length, 1));

    const animate = () => {
      if (abortRef.current) {
        return;
      }

      if (currentIndex < plainContent.length) {
        currentIndex++;
        // For animation, show partial plain text converted to HTML
        const partialText = plainContent.slice(0, currentIndex);
        const partialHtml = containsMarkdown(partialText)
          ? markdownToHtml(partialText)
          : partialText
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/\n/g, '<br />');
        setDisplayedContent(partialHtml);
        animationRef.current = setTimeout(animate, charDelay);
      } else {
        setDisplayedContent(htmlContent);
        setIsComplete(true);
        onAnimationComplete?.();
      }
    };

    animationRef.current = setTimeout(animate, charDelay);

    return () => {
      abortRef.current = true;
      if (animationRef.current) {
        clearTimeout(animationRef.current);
      }
    };
  }, [htmlContent, isAnimating, message.content, onAnimationComplete]);

  const agentConfig = agentId ? AGENT_CONFIG[agentId] : null;

  // Determine styling based on message type
  const getMessageStyles = () => {
    switch (message.type) {
      case 'user':
        return {
          container: 'flex justify-end',
          bubble: 'bg-stone-700 text-parchment-200 rounded-2xl rounded-br-md',
          maxWidth: 'max-w-[80%]',
        };
      case 'agent':
        return {
          container: 'flex justify-start',
          bubble: 'bg-stone-800/80 text-parchment-300 rounded-2xl rounded-bl-md border border-stone-700',
          maxWidth: 'max-w-[90%]',
        };
      case 'thinking':
        // Intermediate "thinking" messages - no bubble, faded, with animated gradient
        return {
          container: 'flex justify-start',
          bubble: 'text-parchment-500/70 text-sm italic', // No background, faded text
          maxWidth: 'max-w-[95%]',
        };
      case 'system':
        return {
          container: 'flex justify-center',
          bubble: 'bg-arcane-900/40 text-arcane-300 rounded-lg border border-arcane-700/50',
          maxWidth: 'max-w-[90%]',
        };
      case 'error':
        return {
          container: 'flex justify-start',
          bubble: 'bg-red-900/30 text-red-300 rounded-lg border border-red-700/50',
          maxWidth: 'max-w-[90%]',
        };
      default:
        return {
          container: 'flex justify-start',
          bubble: 'bg-stone-800 text-parchment-300 rounded-lg',
          maxWidth: 'max-w-[80%]',
        };
    }
  };

  const styles = getMessageStyles();

  // Thinking messages have special rendering - animated shimmer gradient only on the latest one
  if (message.type === 'thinking') {
    return (
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
        className={`${styles.container} mb-2`}
      >
        <div className={`${styles.maxWidth} flex items-start gap-2 pl-10`}>
          {/* Small thinking indicator - animated only for latest */}
          <span className={`text-xs ${isLatestThinking ? 'text-arcane-400/80 animate-pulse' : 'text-arcane-400/40'}`}>
            💭
          </span>
          
          {/* Content with animated gradient shimmer (only on latest) */}
          <div
            className={`
              ${styles.bubble} py-1
              relative overflow-hidden
            `}
          >
            {/* Animated gradient overlay - only show on latest thinking message */}
            {isLatestThinking && (
              <div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-arcane-400/10 to-transparent animate-shimmer"
                style={{
                  backgroundSize: '200% 100%',
                }}
              />
            )}
            <span
              className="relative z-10"
              dangerouslySetInnerHTML={{ __html: displayedContent }}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`${styles.container} mb-3`}
    >
      <div className={`${styles.maxWidth} flex gap-2`}>
        {/* Agent avatar for agent messages */}
        {message.type === 'agent' && agentConfig && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-stone-700 flex items-center justify-center text-lg">
            {agentConfig.emoji}
          </div>
        )}
        
        <div className={`${styles.bubble} px-4 py-2`}>
          {/* Agent name for agent messages */}
          {message.type === 'agent' && agentConfig && (
            <div className="text-xs text-arcane-400 font-medieval mb-1">
              {agentConfig.name}
            </div>
          )}
          
          {/* Message content */}
          <div
            className={`
              chat-message-content prose prose-invert prose-sm max-w-none
              ${!isComplete ? 'animate-pulse-subtle' : ''}
            `}
            dangerouslySetInnerHTML={{ __html: displayedContent }}
          />
        </div>
      </div>
    </motion.div>
  );
});

export default ChatMessage;
