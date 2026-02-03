import { useEffect, useRef, useCallback } from 'react';
import { useCLIStore } from '@/stores/cliStore';
import type { AgentId } from '@/types/agent';
import type { AgentDefinition } from '@/types/cli';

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

// Shared WebSocket state (singleton to survive React StrictMode remounts)
let sharedWs: WebSocket | null = null;
let sharedConnecting = false;
let sharedReconnectTimeout: NodeJS.Timeout | null = null;
let sharedReconnectDelay = INITIAL_RECONNECT_DELAY;
let sharedSessionsInitialized = new Set<AgentId>();
let sharedMessageHandler: ((message: { type: string; payload: unknown }) => void) | null = null;

interface UseCLIReturn {
  isConnected: boolean;
  isProcessing: boolean;
  activeAgent: AgentId | null;
  messages: Array<{ id: string; type: string; content: string; timestamp: Date }>;
  sendMessage: (content: string) => void;
  switchAgent: (agentId: AgentId) => void;
  clearMessages: () => void;
  cancelProcessing: () => void;
  initializeSession: () => void;
}

export function useCLI(): UseCLIReturn {
  const responseBufferRef = useRef<string>('');
  const mountedRef = useRef<boolean>(true);
  
  const {
    activeAgent,
    sessions,
    isConnected,
    isProcessing,
    setActiveAgent,
    addMessage,
    clearMessages: clearStoreMessages,
    setConnected,
    setProcessing,
    setAgentDefinitions,
  } = useCLIStore();

  // Handle messages from server
  const handleServerMessage = useCallback((message: { type: string; payload: unknown }) => {
    switch (message.type) {
      case 'connected': {
        const payload = message.payload as {
          message: string;
          agentDefinitions: Record<string, AgentDefinition>;
        };
        setAgentDefinitions(payload.agentDefinitions as Partial<Record<AgentId, AgentDefinition>>);
        
        // Add welcome message
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          addMessage(agent, {
            type: 'system',
            content: '🔗 Connected to Storm the Keep CLI. Type /help for available commands.',
            agentId: agent,
          });
        }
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
          // System message - add directly and end processing
          addMessage(payload.agentId, {
            type: 'system',
            content: payload.content,
            agentId: payload.agentId,
          });
          // System messages from builtin commands are complete, stop processing
          if (payload.isComplete) {
            setProcessing(false);
          }
        } else if (payload.isComplete) {
          // Streaming complete - add buffered content as agent message
          if (responseBufferRef.current) {
            addMessage(payload.agentId, {
              type: 'agent',
              content: responseBufferRef.current,
              agentId: payload.agentId,
            });
            responseBufferRef.current = '';
          }
          setProcessing(false);
        } else {
          // Streaming chunk - buffer it
          responseBufferRef.current += payload.content;
        }
        break;
      }

      case 'session-ready': {
        // ACP session initialized and ready
        const payload = message.payload as { agentId: AgentId };
        // Ensure it's in the set (should already be, but just in case)
        sharedSessionsInitialized.add(payload.agentId);
        console.log(`✅ ACP session ready for ${payload.agentId}`);
        addMessage(payload.agentId, {
          type: 'system',
          content: '✨ AI session ready. Ask me anything!',
          agentId: payload.agentId,
        });
        break;
      }

      case 'session-error': {
        // ACP session failed to initialize - allow retry
        const payload = message.payload as { agentId: AgentId; error: string };
        sharedSessionsInitialized.delete(payload.agentId);
        console.error(`❌ ACP session error for ${payload.agentId}: ${payload.error}`);
        addMessage(payload.agentId, {
          type: 'error',
          content: `⚠️ AI session failed: ${payload.error}. You can still use built-in commands.`,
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
        break;
      }

      default:
        // Unknown message type - silently ignore
        break;
    }
  }, [addMessage, clearStoreMessages, setActiveAgent, setAgentDefinitions, setProcessing]);

  // Connect to WebSocket with retry logic
  const connect = useCallback(() => {
    // Prevent multiple simultaneous connection attempts
    if (sharedConnecting) {
      return;
    }
    
    if (sharedWs?.readyState === WebSocket.OPEN) {
      // Already connected, just update store state
      setConnected(true);
      return;
    }

    // If there's an existing socket that's connecting, wait for it
    if (sharedWs?.readyState === WebSocket.CONNECTING) {
      return;
    }

    sharedConnecting = true;
    const url = getWebSocketUrl();
    console.log(`🔌 Connecting to WebSocket at ${url}...`);
    
    const ws = new WebSocket(url);
    sharedWs = ws;

    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      sharedConnecting = false;
      setConnected(true);
      // Reset reconnect delay on successful connection
      sharedReconnectDelay = INITIAL_RECONNECT_DELAY;
      // Clear session initialized set - will need to re-init after reconnect
      sharedSessionsInitialized.clear();
      
      // Clear any reconnect timeout
      if (sharedReconnectTimeout) {
        clearTimeout(sharedReconnectTimeout);
        sharedReconnectTimeout = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        // Use the handler from the current hook instance
        if (sharedMessageHandler) {
          sharedMessageHandler(message);
        }
      } catch {
        // Silently ignore parse errors
      }
    };

    ws.onclose = (event) => {
      console.log(`🔌 WebSocket closed (code: ${event.code}, reason: ${event.reason || 'none'})`);
      sharedConnecting = false;
      sharedWs = null;
      setConnected(false);
      
      // Schedule reconnect
      if (!sharedReconnectTimeout) {
        console.log(`⏳ Scheduling reconnect in ${sharedReconnectDelay}ms...`);
        sharedReconnectTimeout = setTimeout(() => {
          sharedReconnectTimeout = null;
          // Increase delay for next attempt (with cap)
          sharedReconnectDelay = Math.min(
            sharedReconnectDelay * RECONNECT_BACKOFF_MULTIPLIER,
            MAX_RECONNECT_DELAY
          );
          connect();
        }, sharedReconnectDelay);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      sharedConnecting = false;
    };
  }, [setConnected]);

  // Update the shared message handler when our callback changes
  useEffect(() => {
    sharedMessageHandler = handleServerMessage;
    return () => {
      // Don't clear if another instance is active
    };
  }, [handleServerMessage]);

  // Initialize ACP session for a specific agent
  const initializeSession = useCallback((targetAgent?: AgentId) => {
    const agent = targetAgent || useCLIStore.getState().activeAgent;
    if (!agent) return;
    
    // Already initialized for this agent
    if (sharedSessionsInitialized.has(agent)) {
      console.log(`✓ Session already initialized for ${agent}`);
      return;
    }

    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) {
      // Not connected yet, session will init after connection
      console.log(`⏳ WebSocket not ready, deferring session init for ${agent}`);
      return;
    }

    console.log(`🚀 Initializing ACP session for ${agent}...`);
    
    // Mark as initializing to prevent duplicate requests
    sharedSessionsInitialized.add(agent);
    
    // Send init-session message to server
    sharedWs.send(JSON.stringify({
      type: 'init-session',
      payload: { agentId: agent },
      timestamp: new Date().toISOString(),
    }));
  }, []);

  // Send message to server
  const sendMessage = useCallback((content: string) => {
    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) {
      // Try to reconnect
      connect();
      return;
    }

    const agent = useCLIStore.getState().activeAgent;
    if (!agent) {
      return;
    }

    // Add user message to store
    addMessage(agent, {
      type: 'user',
      content,
      agentId: agent,
    });

    // Set processing state
    setProcessing(true);
    responseBufferRef.current = '';

    // Send to server
    sharedWs.send(JSON.stringify({
      type: 'input',
      payload: {
        agentId: agent,
        content,
      },
      timestamp: new Date().toISOString(),
    }));
  }, [addMessage, setProcessing, connect]);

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

  // Clear messages for current agent
  const clearMessages = useCallback(() => {
    const agent = useCLIStore.getState().activeAgent;
    if (agent) {
      clearStoreMessages(agent);
    }
  }, [clearStoreMessages]);

  // Cancel ongoing processing
  const cancelProcessing = useCallback(() => {
    if (sharedWs?.readyState === WebSocket.OPEN) {
      sharedWs.send(JSON.stringify({
        type: 'cancel',
        payload: {},
        timestamp: new Date().toISOString(),
      }));
    }
  }, []);

  // Connect on mount
  useEffect(() => {
    mountedRef.current = true;
    
    // Only connect if not already connected
    if (!sharedWs || sharedWs.readyState === WebSocket.CLOSED) {
      connect();
    } else if (sharedWs.readyState === WebSocket.OPEN) {
      // Already connected, update store state
      setConnected(true);
    }

    return () => {
      mountedRef.current = false;
      // Don't close the shared WebSocket on unmount - it survives component remounts
      // The socket will only close when the page is closed/navigated away
    };
  }, [connect, setConnected]);

  // Auto-initialize session when agent changes and connected
  useEffect(() => {
    if (isConnected && activeAgent) {
      // Small delay to let the connection stabilize
      const timer = setTimeout(() => {
        initializeSession(activeAgent);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isConnected, activeAgent, initializeSession]);

  // Get current agent's messages
  const currentMessages = activeAgent ? sessions[activeAgent]?.messages || [] : [];

  return {
    isConnected,
    isProcessing,
    activeAgent,
    messages: currentMessages,
    sendMessage,
    switchAgent,
    clearMessages,
    cancelProcessing,
    initializeSession,
  };
}

// Helper function to get display name for agent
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
