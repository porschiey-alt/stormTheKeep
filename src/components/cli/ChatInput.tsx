import { useState, useRef, useCallback, KeyboardEvent } from 'react';
import { Send, Square } from 'lucide-react';

interface ChatInputProps {
  onSubmit: (input: string) => void;
  disabled?: boolean;
  placeholder?: string;
  agentName?: string;
  /** Whether the agent is currently processing a response */
  isProcessing?: boolean;
  /** Callback to cancel the current processing */
  onCancel?: () => void;
}

/**
 * ChatInput - Text input component for the chat interface
 * Features:
 * - Multiline textarea that grows with content
 * - Submit on Enter, Shift+Enter for new line
 * - Command history with up/down arrows
 * - Send button (swaps to Stop button while processing)
 */
export function ChatInput({
  onSubmit,
  disabled = false,
  placeholder = 'Type your message...',
  agentName,
  isProcessing = false,
  onCancel,
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const historyRef = useRef<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea based on content
  const adjustTextareaHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
    }
  }, []);

  const handleSubmit = useCallback(() => {
    const trimmedValue = value.trim();
    if (trimmedValue && !disabled) {
      // Add to history
      historyRef.current.push(trimmedValue);
      setHistoryIndex(-1);
      
      // Submit and clear
      onSubmit(trimmedValue);
      setValue('');
      
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  }, [value, disabled, onSubmit]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
      return;
    }

    // History navigation with Up/Down arrows
    if (e.key === 'ArrowUp' && !value.includes('\n')) {
      const history = historyRef.current;
      if (history.length > 0) {
        const newIndex = historyIndex === -1 
          ? history.length - 1 
          : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setValue(history[newIndex]);
        e.preventDefault();
      }
    }

    if (e.key === 'ArrowDown' && !value.includes('\n')) {
      const history = historyRef.current;
      if (historyIndex !== -1) {
        if (historyIndex >= history.length - 1) {
          setHistoryIndex(-1);
          setValue('');
        } else {
          const newIndex = historyIndex + 1;
          setHistoryIndex(newIndex);
          setValue(history[newIndex]);
        }
        e.preventDefault();
      }
    }
  }, [value, historyIndex, handleSubmit]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    setHistoryIndex(-1);
    adjustTextareaHeight();
  }, [adjustTextareaHeight]);

  return (
    <div className="flex items-end gap-2 p-3 bg-stone-900 border-t border-stone-700">
      <div className="flex-1 relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled || isProcessing}
          placeholder={isProcessing ? 'Processing…' : agentName ? `Message ${agentName}...` : placeholder}
          rows={1}
          className={`
            w-full px-4 py-2 rounded-lg resize-none
            bg-stone-800 border border-stone-600
            text-parchment-200 placeholder-parchment-600
            focus:outline-none focus:border-arcane-500 focus:ring-1 focus:ring-arcane-500/50
            disabled:opacity-50 disabled:cursor-not-allowed
            transition-colors
          `}
          style={{ minHeight: '42px', maxHeight: '150px' }}
        />
      </div>
      
      {isProcessing ? (
        <button
          onClick={onCancel}
          className={`
            p-2.5 rounded-lg
            bg-red-700 hover:bg-red-600
            text-white
            transition-colors
            flex-shrink-0
            animate-pulse
          `}
          title="Stop processing (Ctrl+C)"
        >
          <Square size={20} fill="currentColor" />
        </button>
      ) : (
        <button
          onClick={handleSubmit}
          disabled={disabled || !value.trim()}
          className={`
            p-2.5 rounded-lg
            bg-arcane-600 hover:bg-arcane-500
            text-white
            disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-arcane-600
            transition-colors
            flex-shrink-0
          `}
          title="Send message (Enter)"
        >
          <Send size={20} />
        </button>
      )}
    </div>
  );
}

export default ChatInput;
