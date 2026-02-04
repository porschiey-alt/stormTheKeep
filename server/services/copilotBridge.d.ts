import { EventEmitter } from 'events';
import type { AgentDefinition } from './agentsParser.js';
export type AgentId = 'lorekeeper' | 'blacksmith' | 'boredguy' | 'protege' | 'wizard';
interface CopilotBridgeOptions {
    copilotPath?: string;
    workingDirectory?: string;
}
/**
 * CopilotBridge manages communication with GitHub Copilot CLI via ACP protocol
 * Each agent maintains its own conversation context and ACP session
 */
export declare class CopilotBridge extends EventEmitter {
    private sessions;
    private agentDefinitions;
    private copilotPath;
    private workingDirectory;
    private copilotAvailable;
    constructor(options?: CopilotBridgeOptions);
    /**
     * Set agent definitions from AGENTS.md
     */
    setAgentDefinitions(definitions: Map<string, AgentDefinition>): void;
    /**
     * Check if Copilot CLI is available
     */
    checkCopilotAvailable(): Promise<boolean>;
    /**
     * Initialize or get an ACP session for an agent
     */
    private getOrCreateACPSession;
    /**
     * Initialize ACP connection for a session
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
    sendMessage(agentId: AgentId, message: string, onChunk: (chunk: string) => void, onComplete: () => void, onError: (error: Error) => void): Promise<void>;
    /**
     * Build prompt with conversation context
     */
    private buildPromptWithContext;
    /**
     * Simulate a response when Copilot is not available
     * This provides a fallback experience for development/testing
     */
    private simulateResponse;
    /**
     * Initialize ACP session for an agent (pre-warms the connection)
     * Call this on page load to reduce first message latency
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
     * Cleanup all sessions
     */
    cleanup(): void;
}
export declare const copilotBridge: CopilotBridge;
export default copilotBridge;
