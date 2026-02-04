import { create } from 'zustand';
import type { AgentId } from '@/types/agent';
import type { CLIMessage, AgentDefinition, CLIState, CLIActions, PermissionRequest } from '@/types/cli';

// Generate unique message ID
const generateId = () => `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

// Sentence ending regex - matches ., !, or ? followed by space or end of string
const SENTENCE_END_REGEX = /[.!?](?:\s|$)/;

// CLI Store - sessions persist in memory only during browser session
interface CLIStore extends CLIState, CLIActions {
  // Transient agent thought state
  currentThought: string;
  thoughtBuffer: string;
  setThoughtChunk: (text: string) => void;
  clearThought: () => void;
}

export const useCLIStore = create<CLIStore>()(
  (set, get) => ({
    // Initial state
    activeAgent: null,
    sessions: {},
    isConnected: false,
    isProcessing: false,
    agentDefinitions: {},
    pendingPermission: null,
    currentThought: '',
    thoughtBuffer: '',

    // Actions
    setActiveAgent: (agentId: AgentId) => {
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

    setPendingPermission: (permission: PermissionRequest | null) => {
      console.log('cliStore: setPendingPermission called with:', permission);
      set({ pendingPermission: permission });
      console.log('cliStore: After set, state.pendingPermission:', useCLIStore.getState().pendingPermission);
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
  })
);

// Selector hooks for common state slices
export const useActiveAgent = () => useCLIStore((state) => state.activeAgent);
export const useIsConnected = () => useCLIStore((state) => state.isConnected);
export const useIsProcessing = () => useCLIStore((state) => state.isProcessing);
export const usePendingPermission = () => useCLIStore((state) => state.pendingPermission);
export const useCurrentThought = () => useCLIStore((state) => state.currentThought);
export const useAgentSession = (agentId: AgentId | null) =>
  useCLIStore((state) => agentId ? state.sessions[agentId] : undefined);
export const useAgentMessages = (agentId: AgentId | null) =>
  useCLIStore((state) => agentId ? state.sessions[agentId]?.messages || [] : []);

export default useCLIStore;
