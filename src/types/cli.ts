import type { AgentId } from './agent';

// CLI message types
export interface CLIMessage {
  id: string;
  type: 'user' | 'agent' | 'system' | 'error';
  content: string;
  timestamp: Date;
  agentId?: AgentId;
}

// Agent definition from AGENTS.md
export interface AgentDefinition {
  name: string;
  description: string;
  prompt: string;
  tools?: AgentTool[];
}

export interface AgentTool {
  name: string;
  type: 'mcp' | 'builtin';
  server?: string;
}

// Session management
export interface AgentSession {
  agentId: AgentId;
  messages: CLIMessage[];
  systemPrompt: string;
  lastActive: Date;
  isActive: boolean;
}

// CLI State
export interface CLIState {
  activeAgent: AgentId | null;
  sessions: Partial<Record<AgentId, AgentSession>>;
  isConnected: boolean;
  isProcessing: boolean;
  agentDefinitions: Partial<Record<AgentId, AgentDefinition>>;
}

// WebSocket message types
export type WSMessageType = 
  | 'connect'
  | 'disconnect'
  | 'input'
  | 'output'
  | 'switch-agent'
  | 'command'
  | 'error'
  | 'agent-definitions';

export interface WSMessage {
  type: WSMessageType;
  payload: unknown;
  timestamp: string;
}

export interface WSInputMessage extends WSMessage {
  type: 'input';
  payload: {
    agentId: AgentId;
    content: string;
  };
}

export interface WSOutputMessage extends WSMessage {
  type: 'output';
  payload: {
    agentId: AgentId;
    content: string;
    isComplete: boolean;
  };
}

export interface WSSwitchAgentMessage extends WSMessage {
  type: 'switch-agent';
  payload: {
    agentId: AgentId;
  };
}

export interface WSCommandMessage extends WSMessage {
  type: 'command';
  payload: {
    command: string;
    args: string[];
  };
}

export interface WSAgentDefinitionsMessage extends WSMessage {
  type: 'agent-definitions';
  payload: {
    definitions: Partial<Record<AgentId, AgentDefinition>>;
  };
}

export interface WSErrorMessage extends WSMessage {
  type: 'error';
  payload: {
    message: string;
    code?: string;
  };
}

// Built-in commands
export type BuiltinCommand = 
  | 'help'
  | 'quest'
  | 'hint'
  | 'verify'
  | 'switch'
  | 'history'
  | 'clear';

export interface ParsedCommand {
  type: 'builtin' | 'chat';
  command?: BuiltinCommand;
  args?: string[];
  content?: string;
}

// CLI Store actions
export interface CLIActions {
  setActiveAgent: (agentId: AgentId) => void;
  addMessage: (agentId: AgentId, message: Omit<CLIMessage, 'id' | 'timestamp'>) => void;
  clearMessages: (agentId: AgentId) => void;
  setConnected: (connected: boolean) => void;
  setProcessing: (processing: boolean) => void;
  setAgentDefinitions: (definitions: Partial<Record<AgentId, AgentDefinition>>) => void;
  initSession: (agentId: AgentId, systemPrompt: string) => void;
}
