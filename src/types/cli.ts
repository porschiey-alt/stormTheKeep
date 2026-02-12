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

// ACP Permission Option (from ACP SDK)
export interface PermissionOption {
  kind: 'allow_once' | 'allow_always' | 'deny' | 'custom';
  name: string;
  optionId: string;
}

// Permission request from Copilot
export interface PermissionRequest {
  id: string;
  agentId: AgentId;
  type: 'shell_command' | 'file_read' | 'file_write' | 'mcp_tool' | 'unknown';
  description: string;
  command?: string;
  path?: string;
  toolName?: string;
  timestamp: Date;
  /** ACP options for this permission (allow_once, allow_always, etc.) */
  options?: PermissionOption[];
}

// Permission response from user
export interface PermissionResponse {
  permissionId: string;
  outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled' | 'edit';
  /** For 'edit' outcome, the user's alternative input */
  editedInput?: string;
  /** The ACP optionId that was selected */
  selectedOptionId?: string;
}

// Tool execution events
export interface ToolEvent {
  agentId: AgentId;
  tool: string;
  status: 'start' | 'output' | 'end' | 'error';
  output?: string;
  error?: string;
  success?: boolean;
  callId?: string;
}

// CLI State
export interface CLIState {
  activeAgent: AgentId | null;
  sessions: Partial<Record<AgentId, AgentSession>>;
  isConnected: boolean;
  isProcessing: boolean;
  agentDefinitions: Partial<Record<AgentId, AgentDefinition>>;
  /** Queue of pending permission requests (multiple can come in at once) */
  pendingPermissions: PermissionRequest[];
  /** Track which agents have initialized ACP sessions and are ready */
  sessionsReady: Partial<Record<AgentId, boolean>>;
}

// WebSocket message types
export type WSMessageType = 
  | 'connect'
  | 'disconnect'
  | 'input'
  | 'output'
  | 'switch-agent'
  | 'agent-switched'
  | 'command'
  | 'error'
  | 'agent-definitions'
  | 'session-ready'
  | 'session-error'
  | 'permission-request'
  | 'permission-response'
  | 'permission-timeout'
  | 'tool-start'
  | 'tool-output'
  | 'tool-end'
  | 'tool-error'
  | 'cancelled'
  | 'clear'
  | 'history-cleared';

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
    isSystem?: boolean;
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

export interface WSPermissionRequestMessage extends WSMessage {
  type: 'permission-request';
  payload: PermissionRequest;
}

export interface WSPermissionResponseMessage extends WSMessage {
  type: 'permission-response';
  payload: PermissionResponse;
}

export interface WSToolEventMessage extends WSMessage {
  type: 'tool-start' | 'tool-output' | 'tool-end' | 'tool-error';
  payload: ToolEvent;
}

export interface WSErrorMessage extends WSMessage {
  type: 'error';
  payload: {
    message: string;
    code?: string;
    agentId?: AgentId;
  };
}

// Storm-specific built-in commands (Copilot commands pass through)
export type BuiltinCommand = 
  | 'quest'
  | 'hint'
  | 'verify'
  | 'switch'
  | 'history'
  | 'clear';

export interface ParsedCommand {
  type: 'builtin' | 'passthrough';
  command?: BuiltinCommand;
  args?: string[];
  content?: string;
}

// CLI Store actions
export interface CLIActions {
  setActiveAgent: (agentId: AgentId) => void;
  addMessage: (agentId: AgentId, message: Omit<CLIMessage, 'id' | 'timestamp'>) => void;
  updateMessage: (agentId: AgentId, messageId: string, updateFn: (message: CLIMessage) => CLIMessage) => void;
  clearMessages: (agentId: AgentId) => void;
  setConnected: (connected: boolean) => void;
  setProcessing: (processing: boolean) => void;
  setAgentDefinitions: (definitions: Partial<Record<AgentId, AgentDefinition>>) => void;
  initSession: (agentId: AgentId, systemPrompt: string) => void;
  /** Add a permission request to the queue */
  addPendingPermission: (permission: PermissionRequest) => void;
  /** Remove a permission from the queue by id */
  removePendingPermission: (permissionId: string) => void;
  /** Clear all pending permissions */
  clearPendingPermissions: () => void;
  /** Mark an agent session as ready (ACP connection established) */
  setSessionReady: (agentId: AgentId, ready: boolean) => void;
  /** Check if an agent session is ready */
  isSessionReady: (agentId: AgentId) => boolean;
}
