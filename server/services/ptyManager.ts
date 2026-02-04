import * as pty from 'node-pty';
import { EventEmitter } from 'events';
import os from 'os';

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
export class PTYManager extends EventEmitter {
  private sessions: Map<AgentId, PTYSession> = new Map();
  private copilotPath: string;
  private workingDirectory: string;
  private shell: string;
  private copilotAvailable: boolean | null = null;

  constructor(options: PTYManagerOptions = {}) {
    super();
    this.copilotPath = options.copilotPath || process.env.COPILOT_CLI_PATH || 'copilot';
    this.workingDirectory = options.workingDirectory || process.cwd();
    
    // Determine shell based on OS
    this.shell = options.shell || (os.platform() === 'win32' 
      ? 'powershell.exe' 
      : process.env.SHELL || '/bin/bash');
  }

  /**
   * Check if Copilot CLI is available
   * TODO: Improve this method when PTY mode is re-enabled:
   *   1. Use direct spawn of `copilot --version` instead of going through a shell
   *   2. Reduce timeout from 10s to 2-3s for faster availability check
   *   3. Don't rely on shell echo - check actual command output
   */
  async checkCopilotAvailable(): Promise<boolean> {
    if (this.copilotAvailable !== null) {
      return this.copilotAvailable;
    }

    return new Promise((resolve) => {
      const testPty = pty.spawn(this.shell, [], {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: this.workingDirectory,
        env: process.env as { [key: string]: string },
      });

      let output = '';
      const timeout = setTimeout(() => {
        testPty.kill();
        this.copilotAvailable = false;
        resolve(false);
      }, 10000);

      testPty.onData((data: string) => {
        output += data;
        // Check for copilot version output
        if (output.includes('copilot') || output.includes('version')) {
          clearTimeout(timeout);
          testPty.kill();
          this.copilotAvailable = true;
          console.log('✅ Copilot CLI available for PTY mode');
          resolve(true);
        }
      });

      testPty.onExit(() => {
        clearTimeout(timeout);
        if (this.copilotAvailable === null) {
          this.copilotAvailable = output.includes('copilot');
          resolve(this.copilotAvailable);
        }
      });

      // Write command to check copilot
      testPty.write(`${this.copilotPath} --version\r`);
    });
  }

  /**
   * Get or create a PTY session for an agent
   */
  async getOrCreateSession(agentId: AgentId): Promise<PTYSession> {
    let session = this.sessions.get(agentId);
    
    if (!session) {
      session = await this.createSession(agentId);
      this.sessions.set(agentId, session);
    }
    
    return session;
  }

  /**
   * Create a new PTY session running Copilot CLI
   */
  private async createSession(agentId: AgentId): Promise<PTYSession> {
    console.log(`🖥️ Creating PTY session for agent: ${agentId}`);
    
    // Spawn copilot directly in interactive mode
    const ptyProcess = pty.spawn(this.copilotPath, [], {
      name: 'xterm-256color',
      cols: 120,
      rows: 30,
      cwd: this.workingDirectory,
      env: {
        ...process.env as { [key: string]: string },
        // Force color output
        TERM: 'xterm-256color',
        FORCE_COLOR: '1',
      },
    });

    const session: PTYSession = {
      agentId,
      pty: ptyProcess,
      isReady: false,
    };

    // Handle PTY output
    ptyProcess.onData((data: string) => {
      // Emit the raw output for the frontend to display
      this.emit('output', {
        agentId,
        data,
        isRaw: true,
      });

      // Check for prompts that indicate copilot is ready
      if (data.includes('>') || data.includes('copilot')) {
        if (!session.isReady) {
          session.isReady = true;
          this.emit('ready', { agentId });
        }
      }

      // Detect permission prompts from Copilot CLI
      if (this.detectPermissionPrompt(data)) {
        this.emit('permission-prompt', {
          agentId,
          data,
        });
      }
    });

    ptyProcess.onExit(({ exitCode, signal }: { exitCode: number; signal?: number }) => {
      console.log(`🔌 PTY session exited for ${agentId} (code: ${exitCode}, signal: ${signal})`);
      this.sessions.delete(agentId);
      this.emit('exit', { agentId, exitCode, signal });
    });

    console.log(`✅ PTY session created for ${agentId}`);
    
    return session;
  }

  /**
   * Detect if the output contains a permission prompt from Copilot
   * Uses line-based patterns to avoid false positives
   */
  private detectPermissionPrompt(data: string): boolean {
    // Copilot CLI shows permission prompts like:
    // "Allow copilot to run: <command>? (y/n)"
    // "Copilot wants to run: <command>"
    // We intentionally make these patterns line-based and more specific to
    // avoid matching benign text such as "They allow us to run tests".
    const permissionPatterns = [
      // Direct Copilot prompts
      /^\s*allow\s+copilot\s+to\s+run\b.*\?\s*(?:\(|\[)?y\/n(?:\)|\])?/im,
      /^\s*copilot\s+wants\s+to\s+run\b.*\?/im,
      // Generic "(y/n)" style permission prompts
      /^\s*permission\b.*\(y\/n\)\s*$/im,
      /^\s*\[y\/n\]\s*$/im,
      // More generic "allow" / "proceed" prompts that end with a question and optional (y/n)
      /^\s*allow\b.*\?\s*(?:\(|\[)?y\/n(?:\)|\])?/im,
      /^\s*proceed\b.*\?\s*(?:\(|\[)?y\/n(?:\)|\])?/im,
    ];

    const lines = data.split(/\r?\n/);
    return lines.some(line => permissionPatterns.some(pattern => pattern.test(line)));
  }

  /**
   * Write input to a PTY session
   */
  write(agentId: AgentId, input: string): boolean {
    const session = this.sessions.get(agentId);
    if (!session) {
      console.warn(`No PTY session found for ${agentId}`);
      return false;
    }
    
    session.pty.write(input);
    return true;
  }

  /**
   * Send a line of input (adds carriage return)
   */
  writeLine(agentId: AgentId, input: string): boolean {
    return this.write(agentId, input + '\r');
  }

  /**
   * Respond to a permission prompt (yes or no)
   */
  respondToPermission(agentId: AgentId, allow: boolean): boolean {
    return this.write(agentId, allow ? 'y\r' : 'n\r');
  }

  /**
   * Resize a PTY session
   */
  resize(agentId: AgentId, cols: number, rows: number): boolean {
    const session = this.sessions.get(agentId);
    if (!session) {
      return false;
    }
    
    session.pty.resize(cols, rows);
    return true;
  }

  /**
   * Kill a specific PTY session
   */
  killSession(agentId: AgentId): void {
    const session = this.sessions.get(agentId);
    if (session) {
      session.pty.kill();
      this.sessions.delete(agentId);
    }
  }

  /**
   * Check if a session exists and is ready
   */
  isSessionReady(agentId: AgentId): boolean {
    return this.sessions.get(agentId)?.isReady || false;
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): AgentId[] {
    return Array.from(this.sessions.keys());
  }

  /**
   * Cleanup all PTY sessions
   */
  cleanup(): void {
    for (const [agentId, session] of this.sessions) {
      console.log(`🧹 Cleaning up PTY session for ${agentId}`);
      session.pty.kill();
    }
    this.sessions.clear();
  }
}

// Export singleton instance
export const ptyManager = new PTYManager();
export default ptyManager;
