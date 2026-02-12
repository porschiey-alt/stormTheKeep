import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import type { AgentId } from '@/types/agent';
import type { CLIMessage } from '@/types/cli';

// Spinner frames for processing animation
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

// Agent display config
const AGENT_CONFIG: Record<AgentId, { emoji: string; name: string }> = {
  lorekeeper: { emoji: '📚', name: 'Lorekeeper' },
  blacksmith: { emoji: '🔨', name: 'Blacksmith' },
  boredguy: { emoji: '😴', name: 'Bored Guy' },
  protege: { emoji: '🌟', name: 'Protégé' },
  wizard: { emoji: '🧙', name: 'Wizard' },
};

// Tool call info for display
interface ToolCallInfo {
  toolName: string;
  callId?: string;
  rawInput?: Record<string, unknown>;
}

/** Build a human-readable summary for the active tool call */
function formatToolSummary(tool: ToolCallInfo): string {
  const name = tool.toolName;
  const input = tool.rawInput;

  // Try to extract the most relevant argument for common tools
  if (input) {
    const path = input.path ?? input.file ?? input.filePath ?? input.filename;
    const command = input.command ?? input.cmd;
    const query = input.query ?? input.search ?? input.regex;
    const url = input.url;

    if (typeof path === 'string') return `\`${name}\`: \`${path}\``;
    if (typeof command === 'string') return `\`${name}\`: \`${command}\``;
    if (typeof query === 'string') return `\`${name}\`: \`${query}\``;
    if (typeof url === 'string') return `\`${name}\`: \`${url}\``;
  }

  return `\`${name}\``;
}

interface ChatTerminalProps {
  activeAgent: AgentId | null;
  messages: CLIMessage[];
  isConnected: boolean;
  isProcessing: boolean;
  /** Whether the agent's session is ready to accept input */
  isSessionReady: boolean;
  /** Whether LLM-based quest verification is running in the background */
  isVerifyingQuest?: boolean;
  currentThought?: string;
  /** Accumulated tool calls during the current processing turn */
  toolCallHistory?: ToolCallInfo[];
  onInput: (input: string) => void;
  onCancel: () => void;
}

/**
 * ChatTerminal - Main chat interface component
 * Features:
 * - Scrollable message area with rich markdown rendering
 * - Text input with submit button
 * - Processing indicator with spinner
 * 
 * Note: Resizing is handled by the parent EmbeddedTerminal component
 */
export function ChatTerminal({
  activeAgent,
  messages,
  isConnected,
  isProcessing,
  isSessionReady,
  isVerifyingQuest = false,
  currentThought = '',
  toolCallHistory = [],
  onInput,
  onCancel,
}: ChatTerminalProps) {
  const [spinnerFrame, setSpinnerFrame] = useState(0);
  
  const messageAreaRef = useRef<HTMLDivElement>(null);

  const agentConfig = activeAgent ? AGENT_CONFIG[activeAgent] : null;

  // Spinner animation
  useEffect(() => {
    if (!isProcessing) return;
    
    const interval = setInterval(() => {
      setSpinnerFrame((prev) => (prev + 1) % SPINNER_FRAMES.length);
    }, 80);
    
    return () => clearInterval(interval);
  }, [isProcessing]);

  // Auto-scroll to bottom when new messages arrive, during streaming, or when tool calls accumulate
  useEffect(() => {
    if (messageAreaRef.current) {
      messageAreaRef.current.scrollTop = messageAreaRef.current.scrollHeight;
    }
  }, [messages, toolCallHistory]);

  // Handle Ctrl+C to cancel processing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'c' && e.ctrlKey && isProcessing) {
        e.preventDefault();
        onCancel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isProcessing, onCancel]);

  return (
    <div className="flex flex-col h-full bg-stone-900">
      {/* Quest Verification Status */}
      {isVerifyingQuest && (
        <div className="flex items-center gap-2 px-4 py-1.5 bg-arcane-900/30 border-b border-arcane-700/30 text-arcane-400 text-xs">
          <span className="animate-pulse">🔍</span>
          <span>Checking for quest completion...</span>
        </div>
      )}

      {/* Message Area - fills available space */}
      <div
        ref={messageAreaRef}
        className="flex-1 overflow-y-auto overflow-x-hidden p-4 chat-scrollbar relative"
      >
        {/* Connecting overlay — shown while session initializes */}
        {isConnected && !isSessionReady && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-stone-900/80">
            <div className="flex flex-col items-center">
              {agentConfig && (
                <div className="text-4xl mb-3 animate-pulse">{agentConfig.emoji}</div>
              )}
              <div className="w-10 h-10 mb-3 border-2 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin" />
              <span className="text-sm text-yellow-400">Connecting to agent…</span>
            </div>
          </div>
        )}

        {/* Welcome message when no messages */}
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-parchment-500">
              {!isConnected ? (
                <div className="flex items-center gap-2 text-yellow-500">
                  <span className="animate-pulse">⏳</span>
                  <span>Connecting to server...</span>
                </div>
              ) : agentConfig ? (
                <div>
                  <div className="text-4xl mb-2">{agentConfig.emoji}</div>
                  <div className="font-medieval text-lg text-arcane-400">
                    {agentConfig.name}
                  </div>
                  <div className="text-sm mt-2">
                    Type <code className="bg-stone-800 px-1.5 py-0.5 rounded">/help</code> for commands
                  </div>
                </div>
              ) : (
                <div>No agent selected</div>
              )}
            </div>
          </div>
        )}

        {/* Messages — skip agent bubbles with no visible content */}
        <AnimatePresence mode="popLayout">
          {messages
            .filter((msg) => msg.type !== 'agent' || msg.content.trim().length > 0)
            .map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                agentId={activeAgent}
              />
            ))}
        </AnimatePresence>

        {/* Processing indicator with shimmer animation */}
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 text-arcane-400 mb-3"
          >
            {agentConfig && (
              <div className="w-8 h-8 rounded-full bg-stone-700 flex items-center justify-center text-lg">
                {agentConfig.emoji}
              </div>
            )}
            <div className="bg-stone-800/80 rounded-2xl rounded-bl-md border border-stone-700 px-4 py-2 relative overflow-hidden">
              {/* Animated shimmer overlay */}
              <div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-arcane-400/10 to-transparent animate-shimmer"
                style={{ backgroundSize: '200% 100%' }}
              />
              <div className="relative z-10">
                <div className="flex items-center">
                  <span className="text-arcane-400 font-mono">
                    {SPINNER_FRAMES[spinnerFrame]}
                  </span>
                  <span className="ml-2 text-parchment-400">
                    {currentThought || 'Thinking...'}
                  </span>
                </div>
                {/* Tool call history bullets (condensed when > 5) */}
                {toolCallHistory.length > 0 && (
                  <div className="mt-1 ml-5 space-y-0.5">
                    {toolCallHistory.length > 5 && (
                      <div className="text-xs text-parchment-500/60 flex items-start gap-1.5 italic">
                        <span className="mt-px">📋</span>
                        <span>{toolCallHistory.length - 5} previous tool actions…</span>
                      </div>
                    )}
                    {(toolCallHistory.length > 5
                      ? toolCallHistory.slice(-5)
                      : toolCallHistory
                    ).map((tool, idx) => (
                      <div
                        key={tool.callId ?? idx}
                        className="text-xs text-parchment-500/80 flex items-start gap-1.5"
                      >
                        <span className="text-arcane-400/60 mt-px">🔧</span>
                        <span dangerouslySetInnerHTML={{
                          __html: formatToolSummary(tool)
                            .replace(/`([^`]+)`/g, '<code class="bg-stone-700/60 px-1 py-0.5 rounded text-parchment-300 font-mono">$1</code>')
                        }} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input Area - disabled when not connected or session not ready; shows Stop button while processing */}
      <ChatInput
        onSubmit={onInput}
        disabled={!isConnected || !isSessionReady}
        placeholder={!isSessionReady ? 'Initializing session...' : undefined}
        agentName={agentConfig?.name}
        isProcessing={isProcessing}
        onCancel={onCancel}
      />
    </div>
  );
}

export default ChatTerminal;
