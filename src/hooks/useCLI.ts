import { useEffect, useRef, useCallback, useState } from 'react';
import { useCLIStore } from '@/stores/cliStore';
import type { AgentId } from '@/types/agent';
import type { AgentDefinition, PermissionRequest } from '@/types/cli';

// WebSocket URL - uses same host as the page
const getWebSocketUrl = () => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  // In development, the backend runs on port 3001
  const host = import.meta.env.DEV ? 'localhost:3001' : window.location.host;
  return `${protocol}//${host}/ws/cli`;
};

// Reconnection configuration
const INITIAL_RECONNECT_DELAY = 1000; // 1 second
const MAX_RECONNECT_DELAY = 10000; // 10 seconds
const RECONNECT_BACKOFF_MULTIPLIER = 1.5;

// Terminal modes
export type TerminalMode = 'pty' | 'acp';

// Shared WebSocket state (singleton to survive React StrictMode remounts)
let sharedWs: WebSocket | null = null;
let sharedConnecting = false;
let sharedReconnectTimeout: NodeJS.Timeout | null = null;
let sharedReconnectDelay = INITIAL_RECONNECT_DELAY;
let sharedSessionsInitialized = new Set<AgentId>();
let sharedMessageHandler: ((message: { type: string; payload: unknown }) => void) | null = null;
let sharedPtyOutputCallbacks: Set<(data: string) => void> = new Set();

interface UseCLIReturn {
  isConnected: boolean;
  isProcessing: boolean;
  activeAgent: AgentId | null;
  messages: Array<{ id: string; type: string; content: string; timestamp: Date }>;
  pendingPermission: PermissionRequest | null;
  currentThought: string;
  terminalMode: TerminalMode;
  modesAvailable: { pty: boolean; acp: boolean };
  sendMessage: (content: string) => void;
  sendRawInput: (data: string) => void;
  switchAgent: (agentId: AgentId) => void;
  setMode: (mode: TerminalMode) => void;
  clearMessages: () => void;
  cancelProcessing: () => void;
  initializeSession: () => void;
  respondToPermission: (outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled', editedInput?: string) => void;
  resizeTerminal: (cols: number, rows: number) => void;
  onPtyOutput: (callback: (data: string) => void) => () => void;
}

export function useCLI(): UseCLIReturn {
  const responseBufferRef = useRef<string>('');
  const mountedRef = useRef<boolean>(true);
  // Default to 'acp' mode since PTY has cross-platform issues (Windows AttachConsole errors)
  const [terminalMode, setTerminalMode] = useState<TerminalMode>('acp');
  const [modesAvailable, setModesAvailable] = useState<{ pty: boolean; acp: boolean }>({ pty: false, acp: false });
  
  const {
    activeAgent,
    sessions,
    isConnected,
    isProcessing,
    pendingPermission,
    currentThought,
    setActiveAgent,
    addMessage,
    clearMessages: clearStoreMessages,
    setConnected,
    setProcessing,
    setAgentDefinitions,
    // Note: Using useCLIStore.getState().setPendingPermission directly in callbacks
    // to avoid stale closures with the singleton WebSocket pattern
  } = useCLIStore();

  // Handle messages from server
  const handleServerMessage = useCallback((message: { type: string; payload: unknown }) => {
    switch (message.type) {
      case 'connected': {
        const payload = message.payload as {
          message: string;
          agentDefinitions: Record<string, AgentDefinition>;
          mode: TerminalMode;
          modesAvailable: { pty: boolean; acp: boolean };
        };
        setAgentDefinitions(payload.agentDefinitions as Partial<Record<AgentId, AgentDefinition>>);
        
        // Set initial mode and available modes
        if (payload.mode) {
          setTerminalMode(payload.mode);
        }
        if (payload.modesAvailable) {
          setModesAvailable(payload.modesAvailable);
        }
        
        // Add welcome message
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          const modeInfo = payload.mode === 'pty' 
            ? 'PTY mode (full Copilot CLI). Use /mode to switch modes.'
            : 'ACP mode (structured chat). Use /mode to switch modes.';
          addMessage(agent, {
            type: 'system',
            content: `🔗 Connected to Storm the Keep CLI - ${modeInfo}`,
            agentId: agent,
          });
        }
        break;
      }

      case 'mode-changed': {
        const payload = message.payload as { mode: TerminalMode };
        setTerminalMode(payload.mode);
        
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          addMessage(agent, {
            type: 'system',
            content: `🔄 Switched to ${payload.mode.toUpperCase()} mode`,
            agentId: agent,
          });
        }
        break;
      }

      case 'pty-output': {
        // Raw PTY output - forward to callbacks for xterm
        const payload = message.payload as { agentId: AgentId; data: string };
        sharedPtyOutputCallbacks.forEach(callback => callback(payload.data));
        break;
      }

      case 'pty-ready': {
        const payload = message.payload as { agentId: AgentId };
        console.log(`✅ PTY ready for ${payload.agentId}`);
        sharedSessionsInitialized.add(payload.agentId);
        break;
      }

      case 'pty-permission-prompt': {
        // Copilot CLI is showing a permission prompt
        const payload = message.payload as { agentId: AgentId; prompt: string };
        console.log(`🔐 PTY permission prompt: ${payload.prompt}`);
        // Create a permission request for the UI - use direct store access
        useCLIStore.getState().setPendingPermission({
          id: `pty-${Date.now()}`,
          agentId: payload.agentId,
          type: 'shell_command',
          description: 'Copilot is asking for permission',
          command: payload.prompt,
          timestamp: new Date(),
        });
        break;
      }

      case 'pty-exit': {
        const payload = message.payload as { agentId: AgentId; exitCode: number };
        console.log(`🔌 PTY exited for ${payload.agentId} (code: ${payload.exitCode})`);
        sharedSessionsInitialized.delete(payload.agentId);
        break;
      }

      case 'output': {
        const payload = message.payload as {
          agentId: AgentId;
          content: string;
          isComplete: boolean;
          isSystem?: boolean;
        };
        
        if (payload.isSystem) {
          addMessage(payload.agentId, {
            type: 'system',
            content: payload.content,
            agentId: payload.agentId,
          });
          if (payload.isComplete) {
            setProcessing(false);
            useCLIStore.getState().clearThought();
          }
        } else if (payload.isComplete) {
          if (responseBufferRef.current) {
            addMessage(payload.agentId, {
              type: 'agent',
              content: responseBufferRef.current,
              agentId: payload.agentId,
            });
            responseBufferRef.current = '';
          }
          setProcessing(false);
          useCLIStore.getState().clearThought();
        } else {
          responseBufferRef.current += payload.content;
        }
        break;
      }

      case 'session-ready': {
        const payload = message.payload as { agentId: AgentId; mode?: TerminalMode };
        sharedSessionsInitialized.add(payload.agentId);
        console.log(`✅ Session ready for ${payload.agentId} (${payload.mode || 'unknown'} mode)`);
        addMessage(payload.agentId, {
          type: 'system',
          content: payload.mode === 'pty' 
            ? '✨ Copilot CLI ready. Try /plugins list or ask anything!'
            : '✨ AI session ready. Ask me anything!',
          agentId: payload.agentId,
        });
        break;
      }

      case 'session-error': {
        const payload = message.payload as { agentId: AgentId; error: string };
        sharedSessionsInitialized.delete(payload.agentId);
        console.error(`❌ Session error for ${payload.agentId}: ${payload.error}`);
        addMessage(payload.agentId, {
          type: 'error',
          content: `⚠️ Session failed: ${payload.error}`,
          agentId: payload.agentId,
        });
        break;
      }

      case 'permission-request': {
        const payload = message.payload as PermissionRequest;
        console.log(`🔐 Permission request received: ${payload.type}`, payload);
        
        // Call store directly to ensure we're updating the actual store
        // Not relying on the destructured setPendingPermission which might be stale
        console.log('🔐 Store state BEFORE setPendingPermission:', useCLIStore.getState().pendingPermission);
        useCLIStore.getState().setPendingPermission(payload);
        console.log('🔐 Store state AFTER setPendingPermission:', useCLIStore.getState().pendingPermission);
        
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          addMessage(agent, {
            type: 'system',
            content: `⚔️ Permission requested: ${payload.description}${payload.command ? `\n$ ${payload.command}` : ''}`,
            agentId: agent,
          });
        }
        break;
      }

      case 'permission-timeout': {
        const payload = message.payload as { id: string; agentId: AgentId };
        console.log(`⏰ Permission timeout: ${payload.id}`);
        
        const currentPermission = useCLIStore.getState().pendingPermission;
        if (currentPermission?.id === payload.id) {
          useCLIStore.getState().setPendingPermission(null);
        }
        
        addMessage(payload.agentId, {
          type: 'system',
          content: '⏰ Permission request timed out',
          agentId: payload.agentId,
        });
        break;
      }

      case 'thought-chunk': {
        // Agent thought chunks - transient thinking text
        const payload = message.payload as { agentId: AgentId; text: string };
        useCLIStore.getState().setThoughtChunk(payload.text);
        break;
      }

      case 'tool-start':
      case 'tool-output':
      case 'tool-end':
        // Tool events are mostly handled via streaming output
        break;

      case 'tool-error': {
        const payload = message.payload as { agentId: AgentId; error: string };
        addMessage(payload.agentId, {
          type: 'error',
          content: `Tool error: ${payload.error}`,
          agentId: payload.agentId,
        });
        break;
      }

      case 'switch-agent':
      case 'agent-switched': {
        const payload = message.payload as { agentId: AgentId };
        setActiveAgent(payload.agentId);
        addMessage(payload.agentId, {
          type: 'system',
          content: `🔄 Switched to ${getAgentDisplayName(payload.agentId)}`,
          agentId: payload.agentId,
        });
        break;
      }

      case 'clear': {
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          clearStoreMessages(agent);
        }
        break;
      }

      case 'error': {
        const payload = message.payload as { message: string; agentId?: AgentId };
        const agent = payload.agentId || useCLIStore.getState().activeAgent;
        if (agent) {
          addMessage(agent, {
            type: 'error',
            content: `❌ Error: ${payload.message}`,
            agentId: agent,
          });
        }
        setProcessing(false);
        responseBufferRef.current = '';
        useCLIStore.getState().clearThought();
        break;
      }

      case 'cancelled': {
        const payload = message.payload as { agentId: AgentId };
        addMessage(payload.agentId, {
          type: 'system',
          content: '⚠️ Processing cancelled',
          agentId: payload.agentId,
        });
        setProcessing(false);
        responseBufferRef.current = '';
        useCLIStore.getState().setPendingPermission(null);
        useCLIStore.getState().clearThought();
        break;
      }

      default:
        console.log('Unknown message type:', message.type, message.payload);
        break;
    }
  }, [addMessage, clearStoreMessages, setActiveAgent, setAgentDefinitions, setProcessing]);

  // Connect to WebSocket
  const connect = useCallback(() => {
    if (sharedConnecting) return;
    
    if (sharedWs?.readyState === WebSocket.OPEN) {
      setConnected(true);
      return;
    }

    if (sharedWs?.readyState === WebSocket.CONNECTING) return;

    sharedConnecting = true;
    const url = getWebSocketUrl();
    console.log(`🔌 Connecting to WebSocket at ${url}...`);
    
    const ws = new WebSocket(url);
    sharedWs = ws;

    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      sharedConnecting = false;
      setConnected(true);
      sharedReconnectDelay = INITIAL_RECONNECT_DELAY;
      sharedSessionsInitialized.clear();
      
      if (sharedReconnectTimeout) {
        clearTimeout(sharedReconnectTimeout);
        sharedReconnectTimeout = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (sharedMessageHandler) {
          sharedMessageHandler(message);
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.onclose = (event) => {
      console.log(`🔌 WebSocket closed (code: ${event.code})`);
      sharedConnecting = false;
      sharedWs = null;
      setConnected(false);
      
      if (!sharedReconnectTimeout) {
        sharedReconnectTimeout = setTimeout(() => {
          sharedReconnectTimeout = null;
          sharedReconnectDelay = Math.min(
            sharedReconnectDelay * RECONNECT_BACKOFF_MULTIPLIER,
            MAX_RECONNECT_DELAY
          );
          connect();
        }, sharedReconnectDelay);
      }
    };

    ws.onerror = () => {
      sharedConnecting = false;
    };
  }, [setConnected]);

  // Update shared message handler
  useEffect(() => {
    sharedMessageHandler = handleServerMessage;
  }, [handleServerMessage]);

  // Initialize session
  const initializeSession = useCallback((targetAgent?: AgentId) => {
    const agent = targetAgent || useCLIStore.getState().activeAgent;
    if (!agent) return;
    
    if (sharedSessionsInitialized.has(agent)) {
      console.log(`✓ Session already initialized for ${agent}`);
      return;
    }

    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) {
      console.log(`⏳ WebSocket not ready, deferring session init for ${agent}`);
      return;
    }

    console.log(`🚀 Initializing session for ${agent}...`);
    sharedSessionsInitialized.add(agent);
    
    sharedWs.send(JSON.stringify({
      type: 'init-session',
      payload: { agentId: agent },
      timestamp: new Date().toISOString(),
    }));
  }, []);

  // Send message (line input)
  const sendMessage = useCallback((content: string) => {
    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) {
      connect();
      return;
    }

    const agent = useCLIStore.getState().activeAgent;
    if (!agent) return;

    // In PTY mode, we don't add messages to store - terminal shows them directly
    // In ACP mode, we add to store
    if (terminalMode === 'acp') {
      addMessage(agent, {
        type: 'user',
        content,
        agentId: agent,
      });
      setProcessing(true);
    }
    responseBufferRef.current = '';

    sharedWs.send(JSON.stringify({
      type: 'input',
      payload: { agentId: agent, content },
      timestamp: new Date().toISOString(),
    }));
  }, [addMessage, setProcessing, connect, terminalMode]);

  // Send raw input (for PTY mode - key by key)
  const sendRawInput = useCallback((data: string) => {
    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) return;

    const agent = useCLIStore.getState().activeAgent;
    if (!agent) return;

    sharedWs.send(JSON.stringify({
      type: 'pty-input',
      payload: { agentId: agent, data },
      timestamp: new Date().toISOString(),
    }));
  }, []);

  // Set terminal mode
  const setMode = useCallback((mode: TerminalMode) => {
    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) return;

    sharedWs.send(JSON.stringify({
      type: 'set-mode',
      payload: { mode },
      timestamp: new Date().toISOString(),
    }));
  }, []);

  // Resize terminal (for PTY mode)
  const resizeTerminal = useCallback((cols: number, rows: number) => {
    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) return;

    sharedWs.send(JSON.stringify({
      type: 'pty-resize',
      payload: { cols, rows },
      timestamp: new Date().toISOString(),
    }));
  }, []);

  // Subscribe to PTY output
  const onPtyOutput = useCallback((callback: (data: string) => void) => {
    sharedPtyOutputCallbacks.add(callback);
    return () => {
      sharedPtyOutputCallbacks.delete(callback);
    };
  }, []);

  // Respond to permission
  const respondToPermission = useCallback((outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled', editedInput?: string) => {
    const permission = useCLIStore.getState().pendingPermission;
    if (!permission) return;

    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) return;

    sharedWs.send(JSON.stringify({
      type: 'permission-response',
      payload: {
        permissionId: permission.id,
        outcome,
        editedInput,
      },
      timestamp: new Date().toISOString(),
    }));

    useCLIStore.getState().setPendingPermission(null);

    const agent = useCLIStore.getState().activeAgent;
    if (agent) {
      let emoji: string;
      let message: string;
      
      switch (outcome) {
        case 'approved':
          emoji = '⚡';
          message = 'Permission granted (once)';
          break;
        case 'approved_session':
          emoji = '🔓';
          message = 'Permission granted (for session)';
          break;
        case 'denied':
          emoji = '🛡️';
          message = 'Permission denied';
          break;
        case 'cancelled':
          emoji = '❌';
          message = editedInput ? `Alternative input: ${editedInput}` : 'Permission cancelled';
          break;
      }
      
      addMessage(agent, {
        type: 'system',
        content: `${emoji} ${message}`,
        agentId: agent,
      });
    }
  }, [addMessage]);

  // Switch agent
  const switchAgent = useCallback((agentId: AgentId) => {
    setActiveAgent(agentId);
    
    if (sharedWs?.readyState === WebSocket.OPEN) {
      sharedWs.send(JSON.stringify({
        type: 'switch-agent',
        payload: { agentId },
        timestamp: new Date().toISOString(),
      }));
    }
  }, [setActiveAgent]);

  // Clear messages
  const clearMessages = useCallback(() => {
    const agent = useCLIStore.getState().activeAgent;
    if (agent) {
      clearStoreMessages(agent);
    }
  }, [clearStoreMessages]);

  // Cancel processing
  const cancelProcessing = useCallback(() => {
    if (sharedWs?.readyState === WebSocket.OPEN) {
      sharedWs.send(JSON.stringify({
        type: 'cancel',
        payload: {},
        timestamp: new Date().toISOString(),
      }));
    }
    useCLIStore.getState().setPendingPermission(null);
  }, []);

  // Connect on mount
  useEffect(() => {
    mountedRef.current = true;
    
    if (!sharedWs || sharedWs.readyState === WebSocket.CLOSED) {
      connect();
    } else if (sharedWs.readyState === WebSocket.OPEN) {
      setConnected(true);
    }

    return () => {
      mountedRef.current = false;
    };
  }, [connect, setConnected]);

  // Auto-initialize session
  useEffect(() => {
    if (isConnected && activeAgent) {
      const timer = setTimeout(() => {
        initializeSession(activeAgent);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isConnected, activeAgent, initializeSession]);

  const currentMessages = activeAgent ? sessions[activeAgent]?.messages || [] : [];

  return {
    isConnected,
    isProcessing,
    activeAgent,
    messages: currentMessages,
    pendingPermission,
    currentThought,
    terminalMode,
    modesAvailable,
    sendMessage,
    sendRawInput,
    switchAgent,
    setMode,
    clearMessages,
    cancelProcessing,
    initializeSession,
    respondToPermission,
    resizeTerminal,
    onPtyOutput,
  };
}

function getAgentDisplayName(agentId: AgentId): string {
  const names: Record<AgentId, string> = {
    lorekeeper: 'The Lorekeeper 📚',
    blacksmith: 'The Blacksmith 🔨',
    boredguy: 'The Bored Guy 😴',
    protege: 'The Protégé 🌟',
    wizard: 'The Wizard 🧙',
  };
  return names[agentId] || agentId;
}

export default useCLI;
