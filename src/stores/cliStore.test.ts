/**
 * Unit tests for cliStore
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useCLIStore } from './cliStore';
import type { AgentId } from '@/types/agent';

// Helper to reset store state
const resetStore = () => {
  useCLIStore.setState({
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
  });
};

describe('cliStore', () => {
  beforeEach(() => {
    resetStore();
  });

  describe('initial state', () => {
    it('should have null activeAgent', () => {
      expect(useCLIStore.getState().activeAgent).toBeNull();
    });

    it('should have empty sessions', () => {
      expect(useCLIStore.getState().sessions).toEqual({});
    });

    it('should have isConnected as false', () => {
      expect(useCLIStore.getState().isConnected).toBe(false);
    });

    it('should have isProcessing as false', () => {
      expect(useCLIStore.getState().isProcessing).toBe(false);
    });

    it('should have empty agentDefinitions', () => {
      expect(useCLIStore.getState().agentDefinitions).toEqual({});
    });

    it('should have empty pendingPermissions', () => {
      expect(useCLIStore.getState().pendingPermissions).toEqual([]);
    });
  });

  describe('setActiveAgent', () => {
    it('should set the active agent', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      
      expect(useCLIStore.getState().activeAgent).toBe('lorekeeper');
    });

    it('should create a session for the agent if none exists', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper).toBeDefined();
      expect(sessions.lorekeeper?.agentId).toBe('lorekeeper');
      expect(sessions.lorekeeper?.messages).toEqual([]);
    });

    it('should update lastActive when switching to existing session', () => {
      const store = useCLIStore.getState();
      
      // Create session
      store.setActiveAgent('lorekeeper');
      const firstActive = useCLIStore.getState().sessions.lorekeeper?.lastActive;
      
      // Switch away and back
      store.setActiveAgent('blacksmith');
      store.setActiveAgent('lorekeeper');
      
      const secondActive = useCLIStore.getState().sessions.lorekeeper?.lastActive;
      expect(secondActive?.getTime()).toBeGreaterThanOrEqual(firstActive?.getTime() || 0);
    });
  });

  describe('addMessage', () => {
    it('should add message to agent session', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      store.addMessage('lorekeeper', {
        type: 'user',
        content: 'Hello',
      });
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.messages).toHaveLength(1);
      expect(sessions.lorekeeper?.messages[0].content).toBe('Hello');
      expect(sessions.lorekeeper?.messages[0].type).toBe('user');
    });

    it('should generate unique message IDs', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      store.addMessage('lorekeeper', { type: 'user', content: 'First' });
      store.addMessage('lorekeeper', { type: 'agent', content: 'Second' });
      
      const { sessions } = useCLIStore.getState();
      const ids = sessions.lorekeeper?.messages.map(m => m.id);
      expect(ids?.[0]).not.toBe(ids?.[1]);
    });

    it('should add timestamp to messages', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      store.addMessage('lorekeeper', { type: 'user', content: 'Test' });
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.messages[0].timestamp).toBeInstanceOf(Date);
    });

    it('should create session if it does not exist when adding message', () => {
      const store = useCLIStore.getState();
      store.addMessage('blacksmith', { type: 'user', content: 'Hello' });
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.blacksmith).toBeDefined();
      expect(sessions.blacksmith?.messages).toHaveLength(1);
    });
  });

  describe('clearMessages', () => {
    it('should clear all messages from session', () => {
      const store = useCLIStore.getState();
      store.setActiveAgent('lorekeeper');
      store.addMessage('lorekeeper', { type: 'user', content: 'Hello' });
      store.addMessage('lorekeeper', { type: 'agent', content: 'Hi' });
      
      store.clearMessages('lorekeeper');
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.messages).toEqual([]);
    });

    it('should not affect other sessions', () => {
      const store = useCLIStore.getState();
      store.addMessage('lorekeeper', { type: 'user', content: 'Hello' });
      store.addMessage('blacksmith', { type: 'user', content: 'World' });
      
      store.clearMessages('lorekeeper');
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.messages).toEqual([]);
      expect(sessions.blacksmith?.messages).toHaveLength(1);
    });
  });

  describe('setConnected', () => {
    it('should set connection status', () => {
      const store = useCLIStore.getState();
      
      store.setConnected(true);
      expect(useCLIStore.getState().isConnected).toBe(true);
      
      store.setConnected(false);
      expect(useCLIStore.getState().isConnected).toBe(false);
    });
  });

  describe('setProcessing', () => {
    it('should set processing status', () => {
      const store = useCLIStore.getState();
      
      store.setProcessing(true);
      expect(useCLIStore.getState().isProcessing).toBe(true);
      
      store.setProcessing(false);
      expect(useCLIStore.getState().isProcessing).toBe(false);
    });
  });

  describe('setAgentDefinitions', () => {
    it('should set agent definitions', () => {
      const store = useCLIStore.getState();
      const definitions = {
        lorekeeper: {
          name: 'Lorekeeper',
          description: 'The keeper of lore',
          prompt: 'You are the lorekeeper...',
        },
      };
      
      store.setAgentDefinitions(definitions);
      
      expect(useCLIStore.getState().agentDefinitions).toEqual(definitions);
    });

    it('should update existing session prompts', () => {
      const store = useCLIStore.getState();
      
      // Create session first
      store.setActiveAgent('lorekeeper');
      
      // Set definitions
      store.setAgentDefinitions({
        lorekeeper: {
          name: 'Lorekeeper',
          description: 'Keeper',
          prompt: 'New system prompt',
        },
      });
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.systemPrompt).toBe('New system prompt');
    });
  });

  describe('initSession', () => {
    it('should initialize a new session with system prompt', () => {
      const store = useCLIStore.getState();
      store.initSession('lorekeeper', 'You are a helpful assistant');
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper).toBeDefined();
      expect(sessions.lorekeeper?.systemPrompt).toBe('You are a helpful assistant');
      expect(sessions.lorekeeper?.messages).toEqual([]);
    });

    it('should not overwrite existing session', () => {
      const store = useCLIStore.getState();
      store.initSession('lorekeeper', 'Original prompt');
      store.addMessage('lorekeeper', { type: 'user', content: 'Hello' });
      
      store.initSession('lorekeeper', 'New prompt');
      
      const { sessions } = useCLIStore.getState();
      expect(sessions.lorekeeper?.systemPrompt).toBe('Original prompt');
      expect(sessions.lorekeeper?.messages).toHaveLength(1);
    });
  });

  describe('permission queue management', () => {
    it('should add permission to queue', () => {
      const store = useCLIStore.getState();
      const permission = {
        id: 'perm-1',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'Run npm install',
        command: 'npm install',
        timestamp: new Date(),
      };
      
      store.addPendingPermission(permission);
      
      expect(useCLIStore.getState().pendingPermissions).toEqual([permission]);
    });

    it('should queue multiple permissions', () => {
      const store = useCLIStore.getState();
      const permission1 = {
        id: 'perm-1',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'First command',
        timestamp: new Date(),
      };
      const permission2 = {
        id: 'perm-2',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'Second command',
        timestamp: new Date(),
      };
      
      store.addPendingPermission(permission1);
      store.addPendingPermission(permission2);
      
      const { pendingPermissions } = useCLIStore.getState();
      expect(pendingPermissions).toHaveLength(2);
      expect(pendingPermissions[0].id).toBe('perm-1');
      expect(pendingPermissions[1].id).toBe('perm-2');
    });

    it('should remove permission by id', () => {
      const store = useCLIStore.getState();
      store.addPendingPermission({
        id: 'perm-1',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'First',
        timestamp: new Date(),
      });
      store.addPendingPermission({
        id: 'perm-2',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'Second',
        timestamp: new Date(),
      });
      
      store.removePendingPermission('perm-1');
      
      const { pendingPermissions } = useCLIStore.getState();
      expect(pendingPermissions).toHaveLength(1);
      expect(pendingPermissions[0].id).toBe('perm-2');
    });

    it('should clear all pending permissions', () => {
      const store = useCLIStore.getState();
      store.addPendingPermission({
        id: 'perm-1',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'Test',
        timestamp: new Date(),
      });
      store.addPendingPermission({
        id: 'perm-2',
        agentId: 'lorekeeper' as AgentId,
        type: 'shell_command' as const,
        description: 'Test 2',
        timestamp: new Date(),
      });
      
      store.clearPendingPermissions();
      
      expect(useCLIStore.getState().pendingPermissions).toEqual([]);
    });
  });

  describe('session readiness management', () => {
    it('should initialize sessionsReady as empty', () => {
      expect(useCLIStore.getState().sessionsReady).toEqual({});
    });

    it('should mark session as ready', () => {
      const store = useCLIStore.getState();
      store.setSessionReady('lorekeeper', true);
      
      expect(useCLIStore.getState().sessionsReady.lorekeeper).toBe(true);
    });

    it('should mark session as not ready', () => {
      const store = useCLIStore.getState();
      store.setSessionReady('lorekeeper', true);
      store.setSessionReady('lorekeeper', false);
      
      expect(useCLIStore.getState().sessionsReady.lorekeeper).toBe(false);
    });

    it('should check if session is ready', () => {
      const store = useCLIStore.getState();
      
      // Initially not ready
      expect(store.isSessionReady('lorekeeper')).toBe(false);
      
      // After marking ready
      store.setSessionReady('lorekeeper', true);
      expect(store.isSessionReady('lorekeeper')).toBe(true);
    });

    it('should handle multiple agents independently', () => {
      const store = useCLIStore.getState();
      store.setSessionReady('lorekeeper', true);
      store.setSessionReady('blacksmith', false);
      
      expect(store.isSessionReady('lorekeeper')).toBe(true);
      expect(store.isSessionReady('blacksmith')).toBe(false);
      expect(store.isSessionReady('wizard')).toBe(false);
    });
  });

  describe('thought management', () => {
    describe('setThoughtChunk', () => {
      it('should accumulate text in thought buffer', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('Hello');
        store.setThoughtChunk(' World');
        
        expect(useCLIStore.getState().thoughtBuffer).toBe('Hello World');
      });

      it('should update currentThought when sentence is complete', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('This is a complete sentence.');
        
        const { currentThought } = useCLIStore.getState();
        expect(currentThought).toBe('This is a complete sentence.');
      });

      it('should detect sentence endings with question marks', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('Is this working? ');
        
        const { currentThought } = useCLIStore.getState();
        expect(currentThought).toBe('Is this working?');
      });

      it('should detect sentence endings with exclamation marks', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('This is exciting! ');
        
        const { currentThought } = useCLIStore.getState();
        expect(currentThought).toBe('This is exciting!');
      });

      it('should show partial thought when buffer exceeds 10 chars', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('This is partial');
        
        const { currentThought } = useCLIStore.getState();
        expect(currentThought).toBe('This is partial');
      });

      it('should not show very short partial thoughts', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('Hi');
        
        // Buffer updated but currentThought not shown yet
        expect(useCLIStore.getState().thoughtBuffer).toBe('Hi');
        expect(useCLIStore.getState().currentThought).toBe('');
      });
    });

    describe('clearThought', () => {
      it('should clear both currentThought and thoughtBuffer', () => {
        const store = useCLIStore.getState();
        store.setThoughtChunk('Some thought content.');
        store.clearThought();
        
        const state = useCLIStore.getState();
        expect(state.currentThought).toBe('');
        expect(state.thoughtBuffer).toBe('');
      });
    });
  });
});
