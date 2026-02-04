import { useEffect } from 'react';
import { Circle } from 'lucide-react';
import { useCLI } from '@/hooks/useCLI';
import { usePendingPermission, useAgentMessages } from '@/stores/cliStore';
import { Terminal } from './Terminal';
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

interface EmbeddedTerminalProps {
  agentId: AgentId;
  className?: string;
}

/**
 * EmbeddedTerminal - A self-contained terminal component for embedding within pages.
 * Unlike the global CLI panel, this is designed to be part of the page layout.
 * It manages its own agent context and connection state.
 */
export function EmbeddedTerminal({ agentId, className = '' }: EmbeddedTerminalProps) {
  const {
    isConnected,
    isProcessing,
    activeAgent,
    currentThought,
    currentToolCall,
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

      <div className={`flex flex-col rounded-lg overflow-hidden border border-stone-700 ${className}`}>
        {/* Header */}
        <div className={`
          flex items-center justify-between px-4 py-2
          bg-gradient-to-r ${agentConfig?.color || 'from-stone-700 to-stone-800'}
          border-b border-stone-600
        `}>
        <div className="flex items-center gap-2">
          <span className="text-lg">{agentConfig?.emoji}</span>
          <span className="font-medieval text-parchment-200">{agentConfig?.name} Terminal</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Processing indicator with thought text */}
          {isProcessing && (
            <div className="flex items-center gap-1 text-xs text-arcane-400 max-w-[300px]">
              <div className="w-2 h-2 rounded-full bg-arcane-400 animate-pulse flex-shrink-0" />
              <span className="truncate">{currentThought || 'Thinking...'}</span>
            </div>
          )}

          {/* Connection status */}
          <div className={`
            flex items-center gap-1 text-xs px-2 py-1 rounded
            ${isConnected ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}
          `}>
            <Circle size={8} fill={isConnected ? '#4ade80' : '#f87171'} />
            <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 min-h-[300px]">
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
      </div>
      </div>
    </>
  );
}

export default EmbeddedTerminal;
