import * as pty from 'node-pty';
import { EventEmitter } from 'events';
export type AgentId = 'lorekeeper' | 'blacksmith' | 'boredguy' | 'protege' | 'wizard';
interface PTYSession {
    agentId: AgentId;
    pty: pty.IPty;
    isReady: boolean;
}
interface PTYManagerOptions {
    copilotPath?: string;
    workingDirectory?: string;
    shell?: string;
}
/**
 * PTYManager provides a true terminal experience for Copilot CLI
 * Each agent gets its own PTY instance running Copilot in interactive mode
 * This allows full support for slash commands like /plugins, /mcp, etc.
 */
export declare class PTYManager extends EventEmitter {
    private sessions;
    private copilotPath;
    private workingDirectory;
    private shell;
    private copilotAvailable;
    constructor(options?: PTYManagerOptions);
    /**
     * Check if Copilot CLI is available
     */
    checkCopilotAvailable(): Promise<boolean>;
    /**
     * Get or create a PTY session for an agent
     */
    getOrCreateSession(agentId: AgentId): Promise<PTYSession>;
    /**
     * Create a new PTY session running Copilot CLI
     */
    private createSession;
    /**
     * Detect if the output contains a permission prompt from Copilot
     */
    private detectPermissionPrompt;
    /**
     * Write input to a PTY session
     */
    write(agentId: AgentId, input: string): boolean;
    /**
     * Send a line of input (adds carriage return)
     */
    writeLine(agentId: AgentId, input: string): boolean;
    /**
     * Respond to a permission prompt (yes or no)
     */
    respondToPermission(agentId: AgentId, allow: boolean): boolean;
    /**
     * Resize a PTY session
     */
    resize(agentId: AgentId, cols: number, rows: number): boolean;
    /**
     * Kill a specific PTY session
     */
    killSession(agentId: AgentId): void;
    /**
     * Check if a session exists and is ready
     */
    isSessionReady(agentId: AgentId): boolean;
    /**
     * Get all active sessions
     */
    getActiveSessions(): AgentId[];
    /**
     * Cleanup all PTY sessions
     */
    cleanup(): void;
}
export declare const ptyManager: PTYManager;
export default ptyManager;
