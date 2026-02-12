import { useEffect, useState, useCallback, useRef } from 'react';
import { Circle, Loader2 } from 'lucide-react';
import { useCLI } from '@/hooks/useCLI';
import { usePendingPermission, useAgentMessages } from '@/stores/cliStore';
import { Terminal } from './Terminal';
import { ChatTerminal } from './ChatTerminal';
import PermissionDialog from './PermissionDialog';
import type { AgentId } from '@/types/agent';

// Agent display config - using arcane blue theme for consistency
const AGENT_CONFIG: Record<AgentId, { emoji: string; name: string; color: string }> = {
  lorekeeper: { emoji: '📚', name: 'Lorekeeper', color: 'from-arcane-600 to-arcane-800' },
  blacksmith: { emoji: '🔨', name: 'Blacksmith', color: 'from-arcane-700 to-arcane-900' },
  boredguy: { emoji: '😴', name: 'Bored Guy', color: 'from-slate-600 to-slate-800' },
  protege: { emoji: '🌟', name: 'Protégé', color: 'from-arcane-500 to-arcane-700' },
  wizard: { emoji: '🧙', name: 'Wizard', color: 'from-purple-600 to-purple-800' },
};

// LocalStorage key for persisting chat height
const CHAT_HEIGHT_STORAGE_KEY = 'stormTheKeep_chatHeight';

/**
 * Get persisted chat height from localStorage
 */
function getPersistedHeight(defaultHeight: number, minHeight: number, maxHeight: number): number {
  try {
    const stored = localStorage.getItem(CHAT_HEIGHT_STORAGE_KEY);
    if (stored) {
      const height = parseInt(stored, 10);
      if (!isNaN(height) && height >= minHeight && height <= maxHeight) {
        return height;
      }
    }
  } catch {
    // localStorage not available, use default
  }
  return defaultHeight;
}

/**
 * Persist chat height to localStorage
 */
function persistHeight(height: number): void {
  try {
    localStorage.setItem(CHAT_HEIGHT_STORAGE_KEY, height.toString());
  } catch {
    // localStorage not available, ignore
  }
}

interface EmbeddedTerminalProps {
  agentId: AgentId;
  className?: string;
  defaultHeight?: number;
  minHeight?: number;
  maxHeight?: number;
}

/**
 * EmbeddedTerminal - A self-contained terminal component for embedding within pages.
 * Unlike the global CLI panel, this is designed to be part of the page layout.
 * It manages its own agent context and connection state.
 *
 * Renders ChatTerminal for ACP mode (chat-style interface) or
 * Terminal (xterm.js) for PTY mode (raw terminal).
 *
 * The container is resizable by dragging the bottom edge.
 * Height is persisted to localStorage across page refreshes.
 */
export function EmbeddedTerminal({
  agentId,
  className = '',
  defaultHeight = 400,
  minHeight = 200,
  maxHeight = 800,
}: EmbeddedTerminalProps) {
  // Initialize height from localStorage or use default
  const [containerHeight, setContainerHeight] = useState(() =>
    getPersistedHeight(defaultHeight, minHeight, maxHeight)
  );
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const {
    isConnected,
    isProcessing,
    isVerifyingQuest,
    isSessionReady,
    activeAgent,
    currentThought,
    currentToolCall,
    toolCallHistory,
    terminalMode,
    sendMessage,
    sendRawInput,
    switchAgent,
    cancelProcessing,
    resizeTerminal,
    onPtyOutput,
    respondToPermission,
  } = useCLI();

  // Get messages directly for this specific agent (not activeAgent)
  // This ensures each terminal shows its own agent's messages
  const messages = useAgentMessages(agentId);
  
  // Get pending permission from store
  const pendingPermission = usePendingPermission();

  // Ensure we're connected to the right agent
  useEffect(() => {
    if (activeAgent !== agentId) {
      switchAgent(agentId);
    }
  }, [agentId, activeAgent, switchAgent]);

  const agentConfig = AGENT_CONFIG[agentId];

  // Use ChatTerminal for ACP mode, Terminal for PTY mode
  const useChatMode = terminalMode === 'acp';

  // Handle drag resize of container and persist to localStorage
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    const startY = e.clientY;
    const startHeight = containerHeight;
    let finalHeight = containerHeight;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientY - startY;
      const newHeight = Math.max(minHeight, Math.min(maxHeight, startHeight + delta));
      finalHeight = newHeight;
      setContainerHeight(newHeight);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      // Persist the final height to localStorage
      persistHeight(finalHeight);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [containerHeight, minHeight, maxHeight]);

  // Calculate content height (container minus header)
  const headerHeight = 44; // Approximate header height

  return (
    <>
      {/* Permission Dialog - shown when Copilot requests permission */}
      <PermissionDialog
        permission={pendingPermission}
        onAllow={() => respondToPermission('approved')}
        onAllowSession={() => respondToPermission('approved_session')}
        onDeny={() => respondToPermission('denied')}
        onCancel={() => respondToPermission('cancelled')}
        onEdit={(input) => respondToPermission('cancelled', input)}
      />

      <div 
        ref={containerRef}
        className={`flex flex-col rounded-lg border border-stone-700 ${className}`}
        style={{ height: containerHeight }}
      >
        {/* Header */}
        <div className={`
          flex items-center justify-between px-4 py-2 flex-shrink-0
          bg-gradient-to-r ${agentConfig?.color || 'from-stone-700 to-stone-800'}
          border-b border-stone-600 rounded-t-lg
        `}>
          <div className="flex items-center gap-2">
            <span className="text-lg">{agentConfig?.emoji}</span>
            <span className="font-medieval text-parchment-200">
              {agentConfig?.name} {useChatMode ? 'Chat' : 'Terminal'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Processing indicator with thought text - only for PTY mode header, ChatTerminal has its own */}
            {!useChatMode && isProcessing && (
              <div className="flex items-center gap-1 text-xs text-arcane-400 max-w-[300px]">
                <div className="w-2 h-2 rounded-full bg-arcane-400 animate-pulse flex-shrink-0" />
                <span className="truncate">{currentThought || 'Thinking...'}</span>
              </div>
            )}

            {/* Connection status */}
            <div className={`
              flex items-center gap-1 text-xs px-2 py-1 rounded
              ${!isConnected
                ? 'bg-red-900/50 text-red-400'
                : !isSessionReady
                  ? 'bg-yellow-900/50 text-yellow-400'
                  : 'bg-green-900/50 text-green-400'}
            `}>
              {isConnected && !isSessionReady ? (
                <Loader2 size={10} className="animate-spin" />
              ) : (
                <Circle size={8} fill={!isConnected ? '#f87171' : '#4ade80'} />
              )}
              <span>{!isConnected ? 'Disconnected' : !isSessionReady ? 'Connecting…' : 'Connected'}</span>
            </div>
          </div>
        </div>

        {/* Terminal/Chat Content */}
        <div 
          className="flex-1 overflow-hidden bg-stone-900"
          style={{ height: containerHeight - headerHeight }}
        >
          {useChatMode ? (
            <ChatTerminal
              activeAgent={agentId}
              messages={messages}
              isConnected={isConnected}
              isProcessing={isProcessing}
              isSessionReady={isSessionReady}
              isVerifyingQuest={isVerifyingQuest}
              currentThought={currentThought}
              toolCallHistory={toolCallHistory}
              onInput={sendMessage}
              onCancel={cancelProcessing}
            />
          ) : (
            <Terminal
              activeAgent={agentId}
              messages={messages}
              isConnected={isConnected}
              isProcessing={isProcessing}
              currentThought={currentThought}
              currentToolCall={currentToolCall}
              mode={terminalMode}
              onInput={sendMessage}
              onRawInput={sendRawInput}
              onResize={resizeTerminal}
              onPtyOutput={onPtyOutput}
              onCancel={cancelProcessing}
            />
          )}
        </div>

        {/* Resize Handle */}
        <div
          onMouseDown={handleDragStart}
          className={`
            h-3 cursor-ns-resize flex items-center justify-center flex-shrink-0
            bg-stone-800 hover:bg-stone-700 transition-colors
            border-t border-stone-700 rounded-b-lg
            ${isDragging ? 'bg-arcane-700' : ''}
          `}
        >
          <div className="w-12 h-1 rounded-full bg-stone-600" />
        </div>
      </div>
    </>
  );
}

export default EmbeddedTerminal;
