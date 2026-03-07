import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AgentId } from '@/types/agent';
import type { CLIMessage, AgentDefinition, CLIState, CLIActions, PermissionRequest } from '@/types/cli';
import { useGameStore } from './gameStore';
import { telemetry } from '@/services/telemetry';

// Generate unique message ID
const generateId = () => `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

// Sentence ending regex - matches ., !, or ? optionally followed by closing quotes/parentheses, then space or end of string
const SENTENCE_END_REGEX = /[.!?](?:["')])?(?:\s|$)/;

// Max messages to persist per agent session to stay within localStorage limits
const MAX_PERSISTED_MESSAGES_PER_AGENT = 200;

// Tool call info for status display
interface ToolCallInfo {
  toolName: string;
  callId?: string;
  rawInput?: Record<string, unknown>;
}

// CLI Store - sessions persist in memory only during browser session
interface CLIStore extends CLIState, CLIActions {
  // Transient agent thought state
  currentThought: string;
  thoughtBuffer: string;
  setThoughtChunk: (text: string) => void;
  clearThought: () => void;
  // Transient tool call state
  currentToolCall: ToolCallInfo | null;
  /** Accumulated tool calls during the current processing turn */
  toolCallHistory: ToolCallInfo[];
  setToolCall: (toolName: string, callId?: string, rawInput?: Record<string, unknown>) => void;
  clearToolCall: () => void;
  /** Clear the accumulated tool call history (called when processing ends) */
  clearToolCallHistory: () => void;
  // Quest verification state (LLM checking for chat objective completion)
  isVerifyingQuest: boolean;
  setVerifyingQuest: (verifying: boolean) => void;
}

export const useCLIStore = create<CLIStore>()(
  persist(
  (set, get) => ({
    // Initial state
    activeAgent: null,
    sessions: {},
    isConnected: false,
    isProcessing: false,
    agentDefinitions: {},
    pendingPermissions: [],
    sessionsReady: {},
    currentThought: '',
    thoughtBuffer: '',
    currentToolCall: null,
    toolCallHistory: [],
    isVerifyingQuest: false,

    // Actions
    setActiveAgent: (agentId: AgentId) => {
      const previousAgent = get().activeAgent;
      
      // Track agent switch if there was a previous agent
      if (previousAgent && previousAgent !== agentId) {
        telemetry.trackEvent({
          name: 'AgentSwitched',
          properties: {
            fromAgent: previousAgent,
            toAgent: agentId,
            userId: useGameStore.getState().player.name || 'anonymous',
            switchMethod: 'ui',
          },
        });
      }
      
      set({ activeAgent: agentId });
      
      // Initialize session if it doesn't exist
      const state = get();
      if (!state.sessions[agentId]) {
        const definition = state.agentDefinitions[agentId];
        set((state) => ({
          sessions: {
            ...state.sessions,
            [agentId]: {
              agentId,
              messages: [],
              systemPrompt: definition?.prompt || '',
              lastActive: new Date(),
              isActive: true,
            },
          },
        }));
      } else {
        // Update last active
        set((state) => ({
          sessions: {
            ...state.sessions,
            [agentId]: {
              ...state.sessions[agentId]!,
              lastActive: new Date(),
              isActive: true,
            },
          },
        }));
      }
    },

    addMessage: (agentId: AgentId, message: Omit<CLIMessage, 'id' | 'timestamp'>) => {
      const newMessage: CLIMessage = {
        ...message,
        id: generateId(),
        timestamp: new Date(),
      };

      // If this is an agent message and the agent is not currently active, set notification
      const state = get();
      if (message.type === 'agent' && state.activeAgent !== agentId) {
        useGameStore.getState().setAgentNotification(agentId, true);
      }

      set((state) => {
        const session = state.sessions[agentId];
        if (!session) {
          // Create session if it doesn't exist
          return {
            sessions: {
              ...state.sessions,
              [agentId]: {
                agentId,
                messages: [newMessage],
                systemPrompt: state.agentDefinitions[agentId]?.prompt || '',
                lastActive: new Date(),
                isActive: state.activeAgent === agentId,
              },
            },
          };
        }

        return {
          sessions: {
            ...state.sessions,
            [agentId]: {
              ...session,
              messages: [...session.messages, newMessage],
              lastActive: new Date(),
            },
          },
        };
      });
    },

    updateMessage: (agentId: AgentId, messageId: string, updateFn: (message: CLIMessage) => CLIMessage) => {
      set((state) => {
        const session = state.sessions[agentId];
        if (!session) return state;

        const messageIndex = session.messages.findIndex(m => m.id === messageId);
        if (messageIndex === -1) return state;

        const updatedMessages = [...session.messages];
        const existingMessage = updatedMessages[messageIndex];
        if (existingMessage) {
          updatedMessages[messageIndex] = updateFn(existingMessage);
        }

        return {
          sessions: {
            ...state.sessions,
            [agentId]: {
              ...session,
              messages: updatedMessages,
              lastActive: new Date(),
            },
          },
        };
      });
    },

    clearMessages: (agentId: AgentId) => {
      set((state) => {
        const session = state.sessions[agentId];
        if (!session) return state;

        return {
          sessions: {
            ...state.sessions,
            [agentId]: {
              ...session,
              messages: [],
            },
          },
        };
      });
    },

    setConnected: (connected: boolean) => {
      set({ isConnected: connected });
    },

    setProcessing: (processing: boolean) => {
      set({ isProcessing: processing });
    },

    setAgentDefinitions: (definitions: Partial<Record<AgentId, AgentDefinition>>) => {
      set({ agentDefinitions: definitions });
      
      // Update existing sessions with new prompts
      set((state) => {
        const updatedSessions = { ...state.sessions };
        for (const [agentId, definition] of Object.entries(definitions)) {
          if (updatedSessions[agentId as AgentId]) {
            updatedSessions[agentId as AgentId] = {
              ...updatedSessions[agentId as AgentId]!,
              systemPrompt: definition.prompt,
            };
          }
        }
        return { sessions: updatedSessions };
      });
    },

    initSession: (agentId: AgentId, systemPrompt: string) => {
      set((state) => {
        if (state.sessions[agentId]) {
          return state; // Session already exists
        }

        return {
          sessions: {
            ...state.sessions,
            [agentId]: {
              agentId,
              messages: [],
              systemPrompt,
              lastActive: new Date(),
              isActive: state.activeAgent === agentId,
            },
          },
        };
      });
    },

    addPendingPermission: (permission: PermissionRequest) => {
      set((state) => ({
        pendingPermissions: [...state.pendingPermissions, permission],
      }));
    },

    removePendingPermission: (permissionId: string) => {
      set((state) => ({
        pendingPermissions: state.pendingPermissions.filter(p => p.id !== permissionId),
      }));
    },

    clearPendingPermissions: () => {
      set({ pendingPermissions: [] });
    },

    setSessionReady: (agentId: AgentId, ready: boolean) => {
      set((state) => ({
        sessionsReady: {
          ...state.sessionsReady,
          [agentId]: ready,
        },
      }));
    },

    isSessionReady: (agentId: AgentId) => {
      return get().sessionsReady[agentId] ?? false;
    },

    setThoughtChunk: (text: string) => {
      const state = get();
      const newBuffer = state.thoughtBuffer + text;
      
      // Check if buffer contains a complete sentence
      const sentenceMatch = SENTENCE_END_REGEX.exec(newBuffer);
      
      if (sentenceMatch) {
        // Found a sentence ending - extract the complete sentence
        const endIndex = sentenceMatch.index + sentenceMatch[0].length;
        const completeSentence = newBuffer.slice(0, endIndex).trim();
        const remaining = newBuffer.slice(endIndex);
        
        // Display the complete sentence and keep remainder in buffer
        set({
          currentThought: completeSentence,
          thoughtBuffer: remaining,
        });
      } else {
        // No complete sentence yet - just update buffer and show partial text
        // Only show if we have a reasonable amount of text
        if (newBuffer.length > 10) {
          set({
            currentThought: newBuffer.trim(),
            thoughtBuffer: newBuffer,
          });
        } else {
          set({ thoughtBuffer: newBuffer });
        }
      }
    },

    clearThought: () => {
      set({
        currentThought: '',
        thoughtBuffer: '',
      });
    },

    setToolCall: (toolName: string, callId?: string, rawInput?: Record<string, unknown>) => {
      const info = { toolName, callId, rawInput };
      set((state) => ({
        currentToolCall: info,
        toolCallHistory: [...state.toolCallHistory, info],
      }));
    },

    clearToolCall: () => {
      set({ currentToolCall: null });
    },

    clearToolCallHistory: () => {
      set({ currentToolCall: null, toolCallHistory: [] });
    },

    setVerifyingQuest: (verifying: boolean) => {
      set({ isVerifyingQuest: verifying });
    },
  }),
  {
    name: 'stk-cli-sessions',
    storage: createJSONStorage(() => localStorage),
    partialize: (state) => {
      // Prune messages per agent to stay within localStorage limits
      const prunedSessions: typeof state.sessions = {};
      for (const [agentId, session] of Object.entries(state.sessions)) {
        if (!session) continue;
        prunedSessions[agentId as AgentId] = {
          ...session,
          messages: session.messages.slice(-MAX_PERSISTED_MESSAGES_PER_AGENT),
        };
      }
      return {
        sessions: prunedSessions,
        activeAgent: state.activeAgent,
      };
    },
    merge: (persistedState, currentState) => {
      const persisted = persistedState as Partial<CLIStore> | undefined;
      if (!persisted) return currentState;

      // Revive Date objects from ISO strings (JSON.parse produces strings, not Dates)
      const revivedSessions: typeof currentState.sessions = {};
      if (persisted.sessions) {
        for (const [agentId, session] of Object.entries(persisted.sessions)) {
          if (!session) continue;
          revivedSessions[agentId as AgentId] = {
            ...session,
            lastActive: new Date(session.lastActive as unknown as string),
            messages: session.messages.map(msg => ({
              ...msg,
              timestamp: new Date(msg.timestamp as unknown as string),
            })),
          };
        }
      }

      return {
        ...currentState,
        sessions: Object.keys(revivedSessions).length > 0 ? revivedSessions : currentState.sessions,
        activeAgent: persisted.activeAgent ?? currentState.activeAgent,
        // Don't restore transient connection/processing state
        isConnected: false,
        isProcessing: false,
        pendingPermissions: [],
        currentThought: '',
        thoughtBuffer: '',
        currentToolCall: null,
        toolCallHistory: [],
        isVerifyingQuest: false,
        sessionsReady: {},
      };
    },
  }
  )
);

// Selector hooks for common state slices
export const useActiveAgent = () => useCLIStore((state) => state.activeAgent);
export const useIsConnected = () => useCLIStore((state) => state.isConnected);
export const useIsProcessing = () => useCLIStore((state) => state.isProcessing);
/** Returns the first pending permission (front of queue), or null if queue is empty */
export const usePendingPermission = () => useCLIStore((state) => state.pendingPermissions[0] ?? null);
/** Returns all pending permissions in the queue */
export const usePendingPermissions = () => useCLIStore((state) => state.pendingPermissions);
export const useCurrentThought = () => useCLIStore((state) => state.currentThought);
export const useCurrentToolCall = () => useCLIStore((state) => state.currentToolCall);
export const useToolCallHistory = () => useCLIStore((state) => state.toolCallHistory);
export const useIsVerifyingQuest = () => useCLIStore((state) => state.isVerifyingQuest);
export const useAgentSession = (agentId: AgentId | null) =>
  useCLIStore((state) => agentId ? state.sessions[agentId] : undefined);
export const useAgentMessages = (agentId: AgentId | null) =>
  useCLIStore((state) => agentId ? state.sessions[agentId]?.messages || [] : []);

export default useCLIStore;
