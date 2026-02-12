import { useMemo, forwardRef } from 'react';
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
}

/**
 * ChatMessage - Renders a single message in the chat interface
 * Features:
 * - Rich HTML/markdown rendering
 * - Natural streaming (content updates as chunks arrive)
 * - Different styling for user/agent/system/error messages
 */
export const ChatMessage = forwardRef<HTMLDivElement, ChatMessageProps>(function ChatMessage({
  message,
  agentId,
}, ref) {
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
            className="chat-message-content prose prose-invert prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: htmlContent }}
          />
        </div>
      </div>
    </motion.div>
  );
});

export default ChatMessage;
