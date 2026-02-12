import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Terminal as TerminalIcon, Maximize2, Minimize2, Circle, Loader2 } from 'lucide-react';
import { useCLI } from '@/hooks/useCLI';
import { useGameStore } from '@/stores/gameStore';
import { usePendingPermission } from '@/stores/cliStore';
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

interface CLIProps {
  defaultMinimized?: boolean;
  defaultHeight?: number;
}

export function CLI({ defaultMinimized = false, defaultHeight = 300 }: CLIProps) {
  const [isMinimized, setIsMinimized] = useState(defaultMinimized);
  const [isMaximized, setIsMaximized] = useState(false);
  const [height, setHeight] = useState(defaultHeight);
  const [isDragging, setIsDragging] = useState(false);
  
  const {
    isConnected,
    isProcessing,
    isVerifyingQuest,
    activeAgent,
    messages,
    isSessionReady,
    // Use direct store selector for pendingPermission to ensure re-render
    // pendingPermission from useCLI wasn't triggering re-renders
    terminalMode,
    currentToolCall,
    toolCallHistory,
    currentThought,
    sendMessage,
    sendRawInput,
    switchAgent,
    // clearMessages, // Available but not used in UI yet
    cancelProcessing,
    respondToPermission,
    resizeTerminal,
    onPtyOutput,
  } = useCLI();

  // Get pendingPermission directly from store to ensure proper subscription
  // This selector subscribes to the specific slice of state
  const pendingPermission = usePendingPermission();

  const { party } = useGameStore();
  const unlockedAgents = party.unlockedAgents;

  // Set default active agent if none selected
  useEffect(() => {
    if (!activeAgent && unlockedAgents.length > 0) {
      switchAgent(unlockedAgents[0]);
    }
  }, [activeAgent, unlockedAgents, switchAgent]);

  // Handle resize drag
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);

    const startY = e.clientY;
    const startHeight = height;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = startY - e.clientY;
      const newHeight = Math.max(150, Math.min(600, startHeight + delta));
      setHeight(newHeight);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const agentConfig = activeAgent ? AGENT_CONFIG[activeAgent] : null;
  
  // Use ChatTerminal for ACP mode, Terminal for PTY mode
  const useChatMode = terminalMode === 'acp';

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

      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{
          y: 0,
          opacity: 1,
          height: isMaximized ? '100%' : isMinimized ? 'auto' : height,
        }}
        transition={{ type: 'spring', damping: 20 }}
        className={`
          fixed bottom-0 left-0 right-0 z-40
          ${isMaximized ? 'top-0' : ''}
          bg-stone-900 border-t border-stone-700
          shadow-2xl
        `}
        /* z-index hierarchy:
         * - CLI terminal: z-40 (below overlays)
         * - PermissionDialog: z-50 (above terminal, below modals)
         * Keep other overlays in range z-41 to z-49 if they need to appear between these components
         */
      >
        {/* Resize Handle - only for PTY mode, ChatTerminal has its own */}
        {!isMinimized && !isMaximized && !useChatMode && (
          <div
            onMouseDown={handleMouseDown}
            className={`
              absolute top-0 left-0 right-0 h-2 cursor-ns-resize
              hover:bg-arcane-500/30 transition-colors
              ${isDragging ? 'bg-arcane-500/50' : ''}
            `}
          />
        )}

        {/* Header */}
        <div className={`
          flex items-center justify-between px-4 py-2
          bg-gradient-to-r ${agentConfig?.color || 'from-stone-700 to-stone-800'}
          border-b border-stone-600
        `}>
          {/* Left: Agent tabs */}
          <div className="flex items-center gap-2">
            {useChatMode ? (
              <MessageSquare size={18} className="text-parchment-300" />
            ) : (
              <TerminalIcon size={18} className="text-parchment-300" />
            )}
            <span className="font-medieval text-parchment-200">
              Party {useChatMode ? 'Chat' : 'CLI'}
            </span>
            
            {/* Agent tabs */}
            <div className="flex items-center gap-1 ml-4">
              {unlockedAgents.map((agentId) => {
                const config = AGENT_CONFIG[agentId];
                const isActive = activeAgent === agentId;
                return (
                  <button
                    key={agentId}
                    onClick={() => switchAgent(agentId)}
                    className={`
                      px-3 py-1 rounded-t text-sm flex items-center gap-1
                      transition-colors
                      ${isActive
                        ? 'bg-stone-900 text-parchment-200 border-t border-x border-stone-600'
                        : 'bg-stone-800/50 text-parchment-400 hover:text-parchment-200'}
                    `}
                  >
                    <span>{config.emoji}</span>
                    <span className="hidden sm:inline">{config.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex items-center gap-2">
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

            {/* Processing indicator - only for PTY mode, ChatTerminal has its own */}
            {!useChatMode && isProcessing && (
              <div className="flex items-center gap-1 text-xs text-arcane-400">
                <div className="w-2 h-2 rounded-full bg-arcane-400 animate-pulse" />
                <span>Processing...</span>
              </div>
            )}

            {/* Permission pending indicator */}
            {pendingPermission && (
              <div className="flex items-center gap-1 text-xs text-amber-400">
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>Permission needed</span>
              </div>
            )}

            {/* Window controls */}
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 hover:bg-stone-700 rounded transition-colors text-parchment-400 hover:text-parchment-200"
              title={isMinimized ? 'Expand' : 'Minimize'}
            >
              {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
            </button>
            <button
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-1 hover:bg-stone-700 rounded transition-colors text-parchment-400 hover:text-parchment-200"
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </div>

        {/* Terminal/Chat Content */}
        <AnimatePresence>
          {!isMinimized && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: isMaximized ? 'calc(100% - 48px)' : height - 48, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              {useChatMode ? (
                <ChatTerminal
                  activeAgent={activeAgent}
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
                  activeAgent={activeAgent}
                  messages={messages}
                  isConnected={isConnected}
                  isProcessing={isProcessing}
                  mode={terminalMode}
                  currentToolCall={currentToolCall}
                  onInput={sendMessage}
                  onRawInput={sendRawInput}
                  onResize={resizeTerminal}
                  onPtyOutput={onPtyOutput}
                  onCancel={cancelProcessing}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}

export default CLI;
