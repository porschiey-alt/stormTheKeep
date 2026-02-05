import { useState, useEffect, useRef, useMemo } from 'react';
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
export function ChatMessage({
  message,
  agentId,
  isAnimating = false,
  onAnimationComplete,
}: ChatMessageProps) {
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

  return (
    <motion.div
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
}

export default ChatMessage;
