import { EventEmitter } from 'events';
import type { MergedAgentDefinition } from './agentConfigMerger.js';
import type { QuestContext } from '../utils/questContext.js';
export type AgentId = 'lorekeeper' | 'blacksmith' | 'boredguy' | 'protege' | 'wizard';
/**
 * Agent permissions for the Copilot bridge
 * Controls what actions an agent is allowed to perform
 * NOTE: These must match the permissions defined in src/types/agent.ts
 */
export interface AgentPermissions {
    /** Can the agent edit/write code files */
    canEditCode: boolean;
    /** Can the agent run shell commands */
    canRunCommands: boolean;
}
/**
 * ACP Permission Option
 */
export interface PermissionOption {
    kind: 'allow_once' | 'allow_always' | 'deny' | 'custom';
    name: string;
    optionId: string;
}
/**
 * Permission request that will be sent to the frontend
 */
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
interface CopilotBridgeOptions {
    copilotPath?: string;
    workingDirectory?: string;
    permissionTimeoutMs?: number;
}
/**
 * CopilotBridge manages communication with GitHub Copilot CLI via ACP protocol
 *
 * Features:
 * - Per-agent sessions with conversation history
 * - Permission request handling with user approval flow
 * - Tool execution event streaming
 * - Full pass-through of Copilot commands
 */
export declare class CopilotBridge extends EventEmitter {
    private sessions;
    private agentDefinitions;
    private pendingPermissions;
    private copilotPath;
    private workingDirectory;
    private copilotAvailable;
    private permissionTimeoutMs;
    private instanceId;
    constructor(options?: CopilotBridgeOptions);
    /**
     * Set the working directory for new ACP sessions.
     * This should be called before initializing sessions to ensure terminals
     * launch in the correct directory (e.g., the repo root where config was found).
     */
    setWorkingDirectory(directory: string): void;
    /**
     * Get agent permissions from merged config or fall back to AGENT_PERMISSIONS constant
     */
    private getAgentPermissions;
    /**
     * Check if a file_write action is PR-related (for blacksmith exception)
     * The blacksmith can write files when creating a PR in ADO/Azure DevOps
     */
    private isPRRelatedAction;
    /**
     * Check if an agent is allowed to perform a specific permission type
     * @param agentId The agent requesting permission
     * @param permissionType The type of permission being requested
     * @param description Optional description/title of the action (used for context-aware exceptions)
     */
    private isPermissionAllowed;
    /**
     * Get a character-appropriate denial message for when an agent cannot perform an action
     */
    private getDenialMessage;
    /**
     * Set agent definitions from merged configuration
     */
    setAgentDefinitions(definitions: Map<string, MergedAgentDefinition>): void;
    /**
     * Check if Copilot CLI is available
     */
    checkCopilotAvailable(): Promise<boolean>;
    /**
     * Check if Copilot CLI is authenticated/logged in
     * Checks Copilot CLI config, environment variables, and gh auth status (in that order)
     */
    checkCopilotLoggedIn(): Promise<{
        loggedIn: boolean;
        method?: string;
        error?: string;
    }>;
    /**
     * Format permission parameters into a human-readable description
     * ACP SDK uses options array with kind, name, and optionId
     * The actual action details are in params.toolCall
     */
    private formatPermissionDescription;
    /**
     * Resolve a pending permission request
     * ACP SDK expects outcome to be "cancelled" or "selected" with optionId
     */
    resolvePermission(permissionId: string, outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled', editedInput?: string): boolean;
    /**
     * Initialize or get an ACP session for an agent
     */
    private getOrCreateACPSession;
    /**
     * Initialize ACP connection for a session with full permission support
     */
    private initializeACPConnection;
    /**
     * Get default prompt for an agent if no AGENTS.md definition exists
     */
    private getDefaultPrompt;
    /**
     * Send a message to an agent via ACP
     * Returns a stream of response chunks
     */
    sendMessage(agentId: AgentId, message: string, onChunk: (chunk: string) => void, onComplete: () => void, onError: (error: Error) => void, questContext?: QuestContext | null): Promise<void>;
    /**
     * Send a verification prompt to the LLM without it appearing in the agent's
     * conversation history or chat log.  Uses the same ACP session but does NOT
     * stream output to the frontend — the response is collected internally and
     * returned as a string.
     *
     * This is used for quest-objective verification: after the agent finishes
     * responding, we silently ask the LLM whether any chat objectives were met.
     */
    sendVerificationPrompt(agentId: AgentId, verificationPrompt: string): Promise<string>;
    /**
     * Build prompt with conversation context
     */
    private buildPromptWithContext;
    /**
     * Simulate a response when Copilot is not available
     */
    private simulateResponse;
    /**
     * Initialize ACP session for an agent (pre-warms the connection)
     */
    initializeSession(agentId: AgentId): Promise<boolean>;
    /**
     * Cancel any ongoing processing for an agent
     */
    cancelProcessing(agentId: AgentId): void;
    /**
     * Clear conversation history for an agent
     */
    clearHistory(agentId: AgentId): void;
    /**
     * Get conversation history for an agent
     */
    getHistory(agentId: AgentId): Array<{
        role: 'user' | 'assistant';
        content: string;
    }>;
    /**
     * Get all pending permissions (for debugging/UI)
     * ACP SDK uses options array instead of permission property
     */
    getPendingPermissions(): PermissionRequest[];
    /**
     * Cleanup all sessions
     */
    cleanup(): void;
}
export declare const copilotBridge: CopilotBridge;
export default copilotBridge;
