import { useEffect, useRef, useCallback, useState } from 'react';
import { useCLIStore } from '@/stores/cliStore';
import { useGameStore } from '@/stores/gameStore';
import type { AgentId } from '@/types/agent';
import { AGENT_UNLOCK_ORDER } from '@/types/agent';
import type { AgentDefinition, CLIMessage, PermissionRequest } from '@/types/cli';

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
  /** Whether LLM-based quest verification is running (non-blocking) */
  isVerifyingQuest: boolean;
  activeAgent: AgentId | null;
  messages: CLIMessage[];
  /** The first/current permission request in the queue, or null if queue is empty */
  pendingPermission: PermissionRequest | null;
  currentThought: string;
  currentToolCall: { toolName: string; callId?: string } | null;
  /** Accumulated list of tool calls during the current processing turn */
  toolCallHistory: Array<{ toolName: string; callId?: string; rawInput?: Record<string, unknown> }>;
  terminalMode: TerminalMode;
  modesAvailable: { pty: boolean; acp: boolean };
  /** Whether the current agent's session is ready to accept input */
  isSessionReady: boolean;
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
  const streamingMessageIdRef = useRef<string | null>(null);

  /**
   * Finalize the current streaming agent message so the next agent chunk
   * starts a new chat bubble.  Call this before inserting any system / error
   * message that should appear *between* parts of the agent response rather
   * than after the final bubble.
   */
  const finalizeStreamingMessage = () => {
    streamingMessageIdRef.current = null;
  };
  const mountedRef = useRef<boolean>(true);
  // Default to 'acp' mode since PTY has cross-platform issues (Windows AttachConsole errors)
  const [terminalMode, setTerminalMode] = useState<TerminalMode>('acp');
  const [modesAvailable, setModesAvailable] = useState<{ pty: boolean; acp: boolean }>({ pty: false, acp: false });
  
  const {
    activeAgent,
    sessions,
    sessionsReady,
    isConnected,
    isProcessing,
    isVerifyingQuest,
    pendingPermissions,
    currentThought,
    currentToolCall,
    toolCallHistory,
    setActiveAgent,
    addMessage,
    clearMessages: clearStoreMessages,
    setConnected,
    setProcessing,
    setAgentDefinitions,
    // Note: Using useCLIStore.getState() methods directly in callbacks
    // to avoid stale closures with the singleton WebSocket pattern
  } = useCLIStore();

  // Get the first pending permission (front of queue) for display
  const pendingPermission = pendingPermissions[0] ?? null;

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
        
        // After connection, restore quest context from persisted game state
        // so the server knows which objectives are already complete
        const gameState = useGameStore.getState();
        if (gameState.quests.current && sharedWs?.readyState === WebSocket.OPEN) {
          sharedWs.send(JSON.stringify({
            type: 'restore-quest-context',
            payload: {
              questId: gameState.quests.current,
              objectiveProgress: gameState.quests.progress[gameState.quests.current]?.objectiveProgress ?? {},
            },
            timestamp: new Date().toISOString(),
          }));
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
            content: `Switched to ${payload.mode.toUpperCase()} mode`,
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
        console.log(`PTY ready for ${payload.agentId}`);
        sharedSessionsInitialized.add(payload.agentId);
        break;
      }

      case 'pty-permission-prompt': {
        // Copilot CLI is showing a permission prompt
        const payload = message.payload as { agentId: AgentId; prompt: string };
        console.log(`PTY permission prompt: ${payload.prompt}`);
        // Create a permission request for the UI - add to queue
        useCLIStore.getState().addPendingPermission({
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
        console.log(`PTY exited for ${payload.agentId} (code: ${payload.exitCode})`);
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
          // Split the streaming bubble so this system message appears in order
          finalizeStreamingMessage();
          addMessage(payload.agentId, {
            type: 'system',
            content: payload.content,
            agentId: payload.agentId,
          });
          if (payload.isComplete) {
            setProcessing(false);
            useCLIStore.getState().clearThought();
            useCLIStore.getState().clearToolCallHistory();
          }
        } else if (payload.isComplete) {
          // Response complete - clear the streaming message ID
          streamingMessageIdRef.current = null;
          setProcessing(false);
          useCLIStore.getState().clearThought();
          useCLIStore.getState().clearToolCallHistory();
        } else {
          // Streaming chunk - create or update message
          if (!streamingMessageIdRef.current) {
            // First chunk - create a new message with a known ID
            const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
            streamingMessageIdRef.current = messageId;
            
            // Manually add message with known ID to the session
            const store = useCLIStore.getState();
            const session = store.sessions[payload.agentId];
            const newMessage: CLIMessage = {
              id: messageId,
              type: 'agent',
              content: payload.content,
              agentId: payload.agentId,
              timestamp: new Date(),
            };
            
            if (session) {
              useCLIStore.setState({
                sessions: {
                  ...store.sessions,
                  [payload.agentId]: {
                    ...session,
                    messages: [...session.messages, newMessage],
                    lastActive: new Date(),
                  },
                },
              });
            }
          } else {
            // Subsequent chunk - update existing message
            const store = useCLIStore.getState();
            store.updateMessage(
              payload.agentId,
              streamingMessageIdRef.current,
              (msg) => ({
                ...msg,
                content: msg.content + payload.content,
              })
            );
          }
        }
        break;
      }

      case 'session-ready': {
        const payload = message.payload as { agentId: AgentId; mode?: TerminalMode };
        sharedSessionsInitialized.add(payload.agentId);
        
        // Mark session as ready in the store
        useCLIStore.getState().setSessionReady(payload.agentId, true);
        
        console.log(`Session ready for ${payload.agentId} (${payload.mode || 'unknown'} mode)`);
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
        
        // Mark session as not ready in the store
        useCLIStore.getState().setSessionReady(payload.agentId, false);
        
        console.error(`Session error for ${payload.agentId}: ${payload.error}`);
        addMessage(payload.agentId, {
          type: 'error',
          content: `Session failed: ${payload.error}`,
          agentId: payload.agentId,
        });
        break;
      }

      case 'permission-request': {
        const payload = message.payload as PermissionRequest;
        console.log(`Permission request received: ${payload.type}`, payload);
        
        // Add permission to the queue (supports multiple concurrent requests)
        const queueLength = useCLIStore.getState().pendingPermissions.length;
        console.log(`Adding permission to queue (queue length before: ${queueLength})`);
        useCLIStore.getState().addPendingPermission(payload);
        console.log(`Queue length after: ${useCLIStore.getState().pendingPermissions.length}`);
        
        const agent = useCLIStore.getState().activeAgent;
        if (agent) {
          // Split the streaming bubble so permission request appears in order
          finalizeStreamingMessage();
          addMessage(agent, {
            type: 'system',
            content: `Permission requested: ${payload.description}${payload.command ? `\n$ ${payload.command}` : ''}`,
            agentId: agent,
          });
        }
        break;
      }

      case 'permission-timeout': {
        const payload = message.payload as { id: string; agentId: AgentId };
        console.log(`Permission timeout: ${payload.id}`);
        
        // Remove the timed-out permission from the queue
        useCLIStore.getState().removePendingPermission(payload.id);
        
        // Split the streaming bubble so timeout message appears in order
        finalizeStreamingMessage();
        addMessage(payload.agentId, {
          type: 'system',
          content: 'Permission request timed out',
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

      case 'intermediate-message': {
        // Intermediate thoughts are not displayed in chat — the processing
        // indicator at the bottom of the chat already shows the agent is working.
        break;
      }

      case 'tool-start': {
        // Tool call started - update status display
        const payload = message.payload as { agentId: AgentId; tool: string; callId?: string; rawInput?: Record<string, unknown> };
        useCLIStore.getState().setToolCall(payload.tool, payload.callId, payload.rawInput);
        break;
      }

      case 'tool-output':
        // Tool output is handled via streaming output in the terminal
        break;

      case 'tool-end': {
        // Tool call ended - clear current indicator but keep history
        useCLIStore.getState().clearToolCall();
        break;
      }

      case 'tool-error': {
        const payload = message.payload as { agentId: AgentId; error: string };
        useCLIStore.getState().clearToolCallHistory();
        // Split the streaming bubble so error appears in order
        finalizeStreamingMessage();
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
        // Don't add "Switched to" messages - each agent has their own terminal
        // so the context is already clear from the UI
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
        // Finalize streaming *before* the error so the bubble splits correctly
        finalizeStreamingMessage();
        if (agent) {
          addMessage(agent, {
            type: 'error',
            content: `Error: ${payload.message}`,
            agentId: agent,
          });
        }
        setProcessing(false);
        useCLIStore.getState().clearThought();
        useCLIStore.getState().clearToolCallHistory();
        break;
      }

      case 'quest-verification-start': {
        // LLM is checking for quest completion — set verifying state
        console.log('[Chat Verify] Quest verification started');
        useCLIStore.getState().setVerifyingQuest(true);
        break;
      }

      case 'quest-verification-end': {
        // LLM quest verification finished
        console.log('[Chat Verify] Quest verification ended');
        useCLIStore.getState().setVerifyingQuest(false);
        break;
      }

      case 'input-queued': {
        // Server acknowledged a queued message during verification
        const payload = message.payload as { agentId: AgentId; position: number };
        console.log(`[Queue] Message queued at position ${payload.position}`);
        break;
      }

      case 'quest-objective-completed': {
        const payload = message.payload as {
          questId: string;
          objectiveId: string;
          matchedOn: 'user_message' | 'agent_response' | 'llm_analysis';
        };
        console.log(`[Chat Verify] Objective ${payload.objectiveId} auto-completed for quest ${payload.questId} via ${payload.matchedOn}`);
        useGameStore.getState().completeObjective(payload.questId, payload.objectiveId);
        break;
      }

      case 'cancelled': {
        const payload = message.payload as { agentId: AgentId };
        // Finalize streaming *before* the cancel message so the bubble splits correctly
        finalizeStreamingMessage();
        addMessage(payload.agentId, {
          type: 'system',
          content: 'Processing cancelled',
          agentId: payload.agentId,
        });
        setProcessing(false);
        useCLIStore.getState().clearPendingPermissions();
        useCLIStore.getState().clearThought();
        useCLIStore.getState().clearToolCallHistory();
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
    console.log(`Connecting to WebSocket at ${url}...`);
    
    const ws = new WebSocket(url);
    sharedWs = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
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
      console.log(`WebSocket closed (code: ${event.code})`);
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
      console.log(`Session already initialized for ${agent}`);
      return;
    }

    if (!sharedWs || sharedWs.readyState !== WebSocket.OPEN) {
      console.log(`WebSocket not ready, deferring session init for ${agent}`);
      return;
    }

    console.log(`Initializing session for ${agent}...`);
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

    // Reset streaming message ID for new request
    streamingMessageIdRef.current = null;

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
    // Get the first permission from the queue (the one being displayed)
    const permissions = useCLIStore.getState().pendingPermissions;
    const permission = permissions[0];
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

    // Remove this permission from the queue (the next one will be displayed)
    useCLIStore.getState().removePendingPermission(permission.id);

    const agent = useCLIStore.getState().activeAgent;
    if (agent) {
      let symbol: string;
      let message: string;
      
      switch (outcome) {
        case 'approved':
          symbol = '⚡';
          message = 'Permission granted (once)';
          break;
        case 'approved_session':
          symbol = '🔓';
          message = 'Permission granted (for session)';
          break;
        case 'denied':
          symbol = '🛡️';
          message = 'Permission denied';
          break;
        case 'cancelled':
          symbol = 'X';
          message = editedInput ? `Alternative input: ${editedInput}` : 'Permission cancelled';
          break;
      }
      
      // Split the streaming bubble so permission response appears in order
      finalizeStreamingMessage();
      addMessage(agent, {
        type: 'system',
        content: `${symbol} ${message}`,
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
    useCLIStore.getState().clearPendingPermissions();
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

  // Background initialization of unlocked agents
  useEffect(() => {
    if (!isConnected) return;

    const { party } = useGameStore.getState();
    const unlockedAgents = party.unlockedAgents;
    
    if (unlockedAgents.length === 0) return;

    // Queue for background initialization - agents to initialize in order
    const agentsToInitialize = AGENT_UNLOCK_ORDER.filter(agentId =>
      unlockedAgents.includes(agentId) && !sharedSessionsInitialized.has(agentId)
    );

    if (agentsToInitialize.length === 0) return;

    console.log('Starting background initialization for agents:', agentsToInitialize);

    // Sequential initialization with delay between each
    let currentIndex = 0;
    const initializeNext = () => {
      if (currentIndex >= agentsToInitialize.length) {
        console.log('Background initialization complete');
        return;
      }

      const agentId = agentsToInitialize[currentIndex];
      
      // Skip if already initialized or being initialized
      if (sharedSessionsInitialized.has(agentId)) {
        console.log(`Skipping ${agentId} - already initialized`);
        currentIndex++;
        // Schedule next after short delay
        setTimeout(initializeNext, 100);
        return;
      }

      console.log(`Background initializing session for ${agentId}...`);
      initializeSession(agentId);
      
      currentIndex++;
      // Wait 2 seconds before initializing next agent to avoid overwhelming the system
      setTimeout(initializeNext, 2000);
    };

    // Start initialization after a short delay to let the active agent initialize first
    const timer = setTimeout(initializeNext, 500);

    return () => clearTimeout(timer);
  }, [isConnected, initializeSession]);

  const currentMessages = activeAgent ? sessions[activeAgent]?.messages || [] : [];
  const isSessionReady = activeAgent ? (sessionsReady[activeAgent] ?? false) : false;

  return {
    isConnected,
    isProcessing,
    isVerifyingQuest,
    activeAgent,
    messages: currentMessages,
    pendingPermission,
    currentThought,
    currentToolCall,
    toolCallHistory,
    terminalMode,
    modesAvailable,
    isSessionReady,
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

export default useCLI;
