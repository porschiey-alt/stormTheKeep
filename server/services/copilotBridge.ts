import { spawn, ChildProcess } from 'child_process';
import { Readable, Writable } from 'stream';
import { EventEmitter } from 'events';
import * as acp from '@agentclientprotocol/sdk';
import type { AgentDefinition } from './agentsParser.js';

export type AgentId = 'lorekeeper' | 'blacksmith' | 'boredguy' | 'protege' | 'wizard';

interface ACPSession {
  agentId: AgentId;
  process: ChildProcess | null;
  connection: acp.ClientSideConnection | null;
  sessionId: string | null;
  systemPrompt: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
  isProcessing: boolean;
}

interface CopilotBridgeOptions {
  copilotPath?: string;
  workingDirectory?: string;
}

/**
 * CopilotBridge manages communication with GitHub Copilot CLI via ACP protocol
 * Each agent maintains its own conversation context and ACP session
 */
export class CopilotBridge extends EventEmitter {
  private sessions: Map<AgentId, ACPSession> = new Map();
  private agentDefinitions: Map<string, AgentDefinition> = new Map();
  private copilotPath: string;
  private workingDirectory: string;
  private copilotAvailable: boolean | null = null;

  constructor(options: CopilotBridgeOptions = {}) {
    super();
    // Path to copilot executable
    this.copilotPath = options.copilotPath || process.env.COPILOT_CLI_PATH || 'copilot';
    this.workingDirectory = options.workingDirectory || process.cwd();
  }

  /**
   * Set agent definitions from AGENTS.md
   */
  setAgentDefinitions(definitions: Map<string, AgentDefinition>): void {
    this.agentDefinitions = definitions;
  }

  /**
   * Check if Copilot CLI is available
   */
  async checkCopilotAvailable(): Promise<boolean> {
    if (this.copilotAvailable !== null) {
      return this.copilotAvailable;
    }

    return new Promise((resolve) => {
      // Try to run 'copilot --version' to check availability
      const check = spawn(this.copilotPath, ['--version'], {
        shell: true,
        windowsHide: true,
      });

      let hasOutput = false;

      check.stdout?.on('data', () => {
        hasOutput = true;
      });

      check.on('error', () => {
        console.log('⚠️  GitHub Copilot CLI not found');
        this.copilotAvailable = false;
        resolve(false);
      });

      check.on('close', (code) => {
        this.copilotAvailable = code === 0 || hasOutput;
        if (this.copilotAvailable) {
          console.log('✅ GitHub Copilot CLI is available (ACP mode)');
        } else {
          console.log('⚠️  GitHub Copilot CLI not available (exit code:', code, ')');
        }
        resolve(this.copilotAvailable);
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        check.kill();
        this.copilotAvailable = false;
        resolve(false);
      }, 5000);
    });
  }

  /**
   * Initialize or get an ACP session for an agent
   */
  private async getOrCreateACPSession(agentId: AgentId): Promise<ACPSession> {
    let session = this.sessions.get(agentId);
    
    if (!session) {
      const definition = this.agentDefinitions.get(agentId);
      session = {
        agentId,
        process: null,
        connection: null,
        sessionId: null,
        systemPrompt: definition?.prompt || this.getDefaultPrompt(agentId),
        conversationHistory: [],
        isProcessing: false,
      };
      this.sessions.set(agentId, session);
    }

    // If we don't have a connection or session, create one
    if (!session.connection || !session.sessionId) {
      await this.initializeACPConnection(session);
    }
    
    return session;
  }

  /**
   * Initialize ACP connection for a session
   */
  private async initializeACPConnection(session: ACPSession): Promise<void> {
    // Spawn copilot process with ACP stdio mode
    const copilotProcess = spawn(this.copilotPath, ['--acp', '--stdio'], {
      stdio: ['pipe', 'pipe', 'inherit'],
      shell: true,
      cwd: this.workingDirectory,
    });

    if (!copilotProcess.stdin || !copilotProcess.stdout) {
      throw new Error('Failed to start Copilot ACP process with piped stdio.');
    }

    session.process = copilotProcess;

    // Create ACP streams (NDJSON over stdio)
    const output = Writable.toWeb(copilotProcess.stdin) as WritableStream<Uint8Array>;
    const input = Readable.toWeb(copilotProcess.stdout) as ReadableStream<Uint8Array>;
    const stream = acp.ndJsonStream(output, input);

    // Store callback for streaming chunks
    let onChunkCallback: ((chunk: string) => void) | null = null;

    const client: acp.Client = {
      async requestPermission(_params) {
        // Cancel tool calls - we don't need them for simple chat
        return { outcome: { outcome: 'cancelled' as const } };
      },

      async sessionUpdate(params) {
        const update = params.update;

        if (update.sessionUpdate === 'agent_message_chunk' && update.content.type === 'text') {
          // Stream the text chunk
          if (onChunkCallback) {
            onChunkCallback(update.content.text);
          }
        }
      },
    };

    const connection = new acp.ClientSideConnection((_agent) => client, stream);

    // Initialize the connection
    await connection.initialize({
      protocolVersion: acp.PROTOCOL_VERSION,
      clientCapabilities: {},
    });

    // Create a new session with the system prompt context
    const sessionResult = await connection.newSession({
      cwd: this.workingDirectory,
      mcpServers: [],
    });

    session.connection = connection;
    session.sessionId = sessionResult.sessionId;

    // Store the onChunk callback setter on the session
    (session as any).setOnChunk = (callback: ((chunk: string) => void) | null) => {
      onChunkCallback = callback;
    };

    console.log(`🔗 ACP session created for agent: ${session.agentId}`);

    // Handle process exit
    copilotProcess.on('exit', () => {
      console.log(`🔌 ACP process exited for agent: ${session.agentId}`);
      session.process = null;
      session.connection = null;
      session.sessionId = null;
    });
  }

  /**
   * Get default prompt for an agent if no AGENTS.md definition exists
   */
  private getDefaultPrompt(agentId: AgentId): string {
    const defaults: Record<AgentId, string> = {
      lorekeeper: 'You are The Lorekeeper, a wise scholar who helps developers understand code through research.',
      blacksmith: 'You are The Blacksmith, focused on code quality, testing, and creating pull requests.',
      boredguy: 'You are The Bored Guy, who enjoys tedious tasks like writing tests and boilerplate.',
      protege: 'You are The Protégé, an eager learner who helps implement features and delegate tasks.',
      wizard: 'You are The Wizard, an architect who designs systems and orchestrates complex workflows.',
    };
    return defaults[agentId];
  }

  /**
   * Send a message to an agent via ACP
   * Returns a stream of response chunks
   */
  async sendMessage(
    agentId: AgentId,
    message: string,
    onChunk: (chunk: string) => void,
    onComplete: () => void,
    onError: (error: Error) => void
  ): Promise<void> {
    // Check if Copilot is available
    const available = await this.checkCopilotAvailable();
    if (!available) {
      // Fall back to simulated response
      this.simulateResponse(agentId, message, onChunk, onComplete);
      return;
    }

    try {
      const session = await this.getOrCreateACPSession(agentId);
      
      if (session.isProcessing) {
        onError(new Error('Agent is currently processing another request'));
        return;
      }

      session.isProcessing = true;

      // Set up chunk streaming callback
      if ((session as any).setOnChunk) {
        (session as any).setOnChunk(onChunk);
      }

      // Build the full prompt with system context and conversation history
      const fullPrompt = this.buildPromptWithContext(session, message);

      // Send prompt via ACP
      const promptResult = await session.connection!.prompt({
        sessionId: session.sessionId!,
        prompt: [{ type: 'text', text: fullPrompt }],
      });

      // Clear the chunk callback
      if ((session as any).setOnChunk) {
        (session as any).setOnChunk(null);
      }

      session.isProcessing = false;

      // Add to conversation history
      session.conversationHistory.push(
        { role: 'user', content: message },
        { role: 'assistant', content: '(response streamed)' }
      );

      // Check stop reason
      if (promptResult.stopReason !== 'end_turn') {
        console.log(`Prompt finished with stopReason=${promptResult.stopReason}`);
      }

      onComplete();

    } catch (error) {
      console.error('ACP error:', error);
      
      // Get session to reset state
      const session = this.sessions.get(agentId);
      if (session) {
        session.isProcessing = false;
        // Clear the chunk callback
        if ((session as any).setOnChunk) {
          (session as any).setOnChunk(null);
        }
      }
      
      onError(error as Error);
    }
  }

  /**
   * Build prompt with conversation context
   */
  private buildPromptWithContext(session: ACPSession, message: string): string {
    const contextLines: string[] = [
      '# System Context',
      session.systemPrompt,
      '',
    ];

    // Include conversation history if any
    if (session.conversationHistory.length > 0) {
      contextLines.push('# Conversation History');
      const recentHistory = session.conversationHistory.slice(-6);
      for (const turn of recentHistory) {
        contextLines.push(`${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.content}`);
      }
      contextLines.push('');
    }

    contextLines.push('# Current Request', `User: ${message}`);

    return contextLines.join('\n');
  }

  /**
   * Simulate a response when Copilot is not available
   * This provides a fallback experience for development/testing
   */
  private simulateResponse(
    agentId: AgentId,
    message: string,
    onChunk: (chunk: string) => void,
    onComplete: () => void
  ): void {
    // Get or create session - properly typed
    let session = this.sessions.get(agentId);
    if (!session) {
      const definition = this.agentDefinitions.get(agentId);
      session = {
        agentId,
        process: null,
        connection: null,
        sessionId: null,
        systemPrompt: definition?.prompt || this.getDefaultPrompt(agentId),
        conversationHistory: [] as Array<{ role: 'user' | 'assistant'; content: string }>,
        isProcessing: false,
      };
      this.sessions.set(agentId, session);
    }
    
    session.isProcessing = true;

    const definition2 = this.agentDefinitions.get(agentId);
    const agentName = definition2?.name || agentId;

    const response = `*${agentName} considers your question...*\n\n` +
      `I would help you with: "${message}"\n\n` +
      `However, GitHub Copilot CLI is not currently available. ` +
      `Please ensure you have:\n` +
      `1. GitHub Copilot CLI installed ('copilot' command)\n` +
      `2. Authenticated with GitHub\n` +
      `3. The 'copilot' command accessible in your PATH\n\n` +
      `Once installed, the CLI will use the ACP protocol for communication!`;

    // Simulate streaming by sending chunks with delays
    const words = response.split(' ');
    let index = 0;

    const sendChunk = () => {
      if (index < words.length) {
        const chunk = words[index] + (index < words.length - 1 ? ' ' : '');
        onChunk(chunk);
        index++;
        setTimeout(sendChunk, 30 + Math.random() * 20);
      } else {
        session.isProcessing = false;
        session.conversationHistory.push(
          { role: 'user', content: message },
          { role: 'assistant', content: response }
        );
        onComplete();
      }
    };

    setTimeout(sendChunk, 100);
  }

  /**
   * Initialize ACP session for an agent (pre-warms the connection)
   * Call this on page load to reduce first message latency
   */
  async initializeSession(agentId: AgentId): Promise<boolean> {
    try {
      // Check if Copilot is available
      const available = await this.checkCopilotAvailable();
      if (!available) {
        // Still return true - we'll use simulated responses
        return true;
      }

      // Get or create the session (this initializes the ACP connection)
      await this.getOrCreateACPSession(agentId);
      return true;
    } catch (error) {
      console.error(`Failed to initialize session for ${agentId}:`, error);
      return false;
    }
  }

  /**
   * Cancel any ongoing processing for an agent
   */
  cancelProcessing(agentId: AgentId): void {
    const session = this.sessions.get(agentId);
    if (session) {
      session.isProcessing = false;
      if ((session as any).setOnChunk) {
        (session as any).setOnChunk(null);
      }
      // Kill the process to stop processing
      if (session.process) {
        session.process.kill('SIGTERM');
        session.process = null;
        session.connection = null;
        session.sessionId = null;
      }
    }
  }

  /**
   * Clear conversation history for an agent
   */
  clearHistory(agentId: AgentId): void {
    const session = this.sessions.get(agentId);
    if (session) {
      session.conversationHistory = [];
    }
  }

  /**
   * Get conversation history for an agent
   */
  getHistory(agentId: AgentId): Array<{ role: 'user' | 'assistant'; content: string }> {
    return this.sessions.get(agentId)?.conversationHistory || [];
  }

  /**
   * Cleanup all sessions
   */
  cleanup(): void {
    for (const [agentId, session] of this.sessions) {
      this.cancelProcessing(agentId);
      if (session.process) {
        session.process.stdin?.end();
        session.process.kill('SIGTERM');
      }
    }
    this.sessions.clear();
  }
}

// Export singleton instance
export const copilotBridge = new CopilotBridge();
export default copilotBridge;
