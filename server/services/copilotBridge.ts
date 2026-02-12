import { spawn, ChildProcess } from 'child_process';
import { Readable, Writable } from 'stream';
import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import * as acp from '@agentclientprotocol/sdk';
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
 * Default agent permissions
 * - Lorekeeper: Cannot edit code or run commands (research only)
 * - Blacksmith: Cannot edit code but CAN run commands (for PR workflows)
 * - Others: Full permissions
 */
const AGENT_PERMISSIONS: Record<AgentId, AgentPermissions> = {
  lorekeeper: { canEditCode: false, canRunCommands: false },
  blacksmith: { canEditCode: false, canRunCommands: true },
  boredguy: { canEditCode: true, canRunCommands: true },
  protege: { canEditCode: true, canRunCommands: true },
  wizard: { canEditCode: true, canRunCommands: true },
};

/**
 * Character-appropriate denial messages for when an agent cannot perform an action
 * These maintain the RPG fantasy theme and explain why the action was refused
 */
const AGENT_DENIAL_MESSAGES: Record<AgentId, { codeEdit: string; command: string }> = {
  lorekeeper: {
    codeEdit: `*adjusts spectacles and steps back*\n\nAh, I'm far too fragile for that sort of work, adventurer. These old hands are meant for turning pages, not forging code.\n\nBesides, my role is to *teach* you, not to do it for you. Knowledge is most valuable when earned through practice!\n\nOnce you've mastered the art yourself, I'm certain the other party members we unlock would be more than willing to help with the heavy lifting. The Bored Guy, in particular, seems to *enjoy* that sort of tedious work...`,
    command: `*clutches tome protectively*\n\nRun commands? Oh my, no no no. I haven't left this library in centuries, and I certainly won't be venturing into the terminal now.\n\nMy expertise lies in explaining the ancient texts, not executing them. Perhaps one of the more... *adventurous* party members could assist you with such matters?`,
  },
  blacksmith: {
    codeEdit: `*sets down hammer with a heavy clang*\n\nHold there, adventurer. I forge *pull requests*, not the code itself. That's not my craft.\n\nBring me code that's already been smithed by you or another party member, and I'll help you temper it for review. I'll ensure it's battle-tested with proper tests and ready for the fires of production.\n\nBut the actual writing? That's a job for the Bored Guy, the Protégé, or perhaps even the Wizard himself.`,
    command: ``, // Blacksmith CAN run commands, this shouldn't be used
  },
  boredguy: {
    codeEdit: ``, // Boredguy CAN edit code
    command: ``, // Boredguy CAN run commands
  },
  protege: {
    codeEdit: ``, // Protege CAN edit code
    command: ``, // Protege CAN run commands
  },
  wizard: {
    codeEdit: ``, // Wizard CAN edit code
    command: ``, // Wizard CAN run commands
  },
};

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

/**
 * Pending permission waiting for user response
 */
interface PendingPermission {
  id: string;
  agentId: AgentId;
  params: acp.RequestPermissionRequest;
  resolve: (result: acp.RequestPermissionResponse) => void;
  timestamp: Date;
  timeoutId: NodeJS.Timeout;
}


/**
 * ACP SDK SessionUpdate type extensions
 * These types extend the base ACP SDK types for better type safety
 */
interface ACPAgentMessageChunk {
  sessionUpdate: 'agent_message_chunk';
  content?: {
    type: 'text';
    text: string;
  };
}

interface ACPToolCallStart {
  sessionUpdate: 'tool_call_start';
  toolName?: string;
  callId?: string;
}

interface ACPToolCallOutput {
  sessionUpdate: 'tool_call_output';
  output?: string;
  callId?: string;
}

interface ACPToolCallEnd {
  sessionUpdate: 'tool_call_end';
  callId?: string;
}

interface ACPToolCallError {
  sessionUpdate: 'tool_call_error';
  error?: string;
  callId?: string;
}

interface ACPAgentThoughtChunk {
  sessionUpdate: 'agent_thought_chunk';
  content?: {
    type: 'text';
    text: string;
  };
}

/**
 * New ACP tool_call session update type
 * This is sent when a tool starts (status: 'pending') or changes state
 */
interface ACPToolCall {
  sessionUpdate: 'tool_call';
  kind?: string;
  title?: string;
  status?: 'pending' | 'running' | 'completed' | 'failed';
  toolCallId?: string;
  rawInput?: Record<string, unknown>;
}

/**
 * New ACP tool_call_update session update type
 * This is sent when a tool produces output or completes
 */
interface ACPToolCallUpdate {
  sessionUpdate: 'tool_call_update';
  status?: 'running' | 'completed' | 'failed';
  toolCallId?: string;
  content?: Array<{
    type: 'content';
    content: {
      type: 'text';
      text: string;
    };
  }>;
  rawOutput?: {
    content?: string;
    message?: string;
    code?: string;
  };
}

type ACPSessionUpdate = ACPAgentMessageChunk | ACPToolCallStart | ACPToolCallOutput | ACPToolCallEnd | ACPToolCallError | ACPAgentThoughtChunk | ACPToolCall | ACPToolCallUpdate;

interface ACPSession {
  agentId: AgentId;
  process: ChildProcess | null;
  connection: acp.ClientSideConnection | null;
  sessionId: string | null;
  systemPrompt: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
  isProcessing: boolean;
  onChunkCallback: ((chunk: string) => void) | null;
  /** Buffer to accumulate message chunks */
  messageBuffer: string;
  /** Count of active tool calls - when > 0, messages are thoughts; when 0, messages are final response */
  activeToolCalls: number;
}

interface CopilotBridgeOptions {
  copilotPath?: string;
  workingDirectory?: string;
  permissionTimeoutMs?: number;
}

// Permission timeout default: 60 seconds (overridable via COPILOT_PERMISSION_TIMEOUT_MS env var)
const DEFAULT_PERMISSION_TIMEOUT_MS = (() => {
  const envValue = process.env.COPILOT_PERMISSION_TIMEOUT_MS;
  const parsed = envValue ? Number.parseInt(envValue, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60000;
})();

/**
 * CopilotBridge manages communication with GitHub Copilot CLI via ACP protocol
 * 
 * Features:
 * - Per-agent sessions with conversation history
 * - Permission request handling with user approval flow
 * - Tool execution event streaming
 * - Full pass-through of Copilot commands
 */
export class CopilotBridge extends EventEmitter {
  private sessions: Map<AgentId, ACPSession> = new Map();
  private agentDefinitions: Map<string, MergedAgentDefinition> = new Map();
  private pendingPermissions: Map<string, PendingPermission> = new Map();
  private copilotPath: string;
  private workingDirectory: string;
  private copilotAvailable: boolean | null = null;
  private permissionTimeoutMs: number;
  private instanceId: string;

  constructor(options: CopilotBridgeOptions = {}) {
    super();
    this.instanceId = Math.random().toString(36).slice(2, 8);
    this.copilotPath = options.copilotPath || process.env.COPILOT_CLI_PATH || 'copilot';
    this.workingDirectory = options.workingDirectory || process.cwd();
    this.permissionTimeoutMs = options.permissionTimeoutMs || DEFAULT_PERMISSION_TIMEOUT_MS;
    console.log(`CopilotBridge instance ${this.instanceId} created`);
  }

  /**
   * Set the working directory for new ACP sessions.
   * This should be called before initializing sessions to ensure terminals
   * launch in the correct directory (e.g., the repo root where config was found).
   */
  setWorkingDirectory(directory: string): void {
    this.workingDirectory = directory;
    console.log(`CopilotBridge working directory set to: ${directory}`);
  }

  /**
   * Get agent permissions from merged config or fall back to AGENT_PERMISSIONS constant
   */
  private getAgentPermissions(agentId: AgentId): AgentPermissions {
    // Try to get from merged config first
    const definition = this.agentDefinitions.get(agentId);
    if (definition && 'permissions' in definition) {
      return definition.permissions;
    }
    // Fall back to hardcoded permissions
    return AGENT_PERMISSIONS[agentId] ?? { canEditCode: true, canRunCommands: true };
  }

  /**
   * Check if a file_write action is PR-related (for blacksmith exception)
   * The blacksmith can write files when creating a PR in ADO/Azure DevOps
   */
  private isPRRelatedAction(description: string): boolean {
    const lowerDesc = description.toLowerCase();
    const prKeywords = [
      'pull request',
      'pull_request',
      'pullrequest',
      'pr ',
      ' pr',
      'ado',
      'azure devops',
      'azure-devops',
      'azdo',
      'create pr',
      'submit pr',
      'open pr',
    ];
    return prKeywords.some(keyword => lowerDesc.includes(keyword));
  }

  /**
   * Check if an agent is allowed to perform a specific permission type
   * @param agentId The agent requesting permission
   * @param permissionType The type of permission being requested
   * @param description Optional description/title of the action (used for context-aware exceptions)
   */
  private isPermissionAllowed(
    agentId: AgentId,
    permissionType: PermissionRequest['type'],
    description?: string
  ): boolean {
    const permissions = this.getAgentPermissions(agentId);

    switch (permissionType) {
      case 'file_write':
        // Standard check: does the agent have code edit permission?
        if (permissions.canEditCode) {
          return true;
        }
        // Special exception: blacksmith can write files when creating a PR
        if (agentId === 'blacksmith' && description && this.isPRRelatedAction(description)) {
          console.log(`Blacksmith file_write allowed for PR-related action: "${description}"`);
          return true;
        }
        return false;
      case 'shell_command':
        return permissions.canRunCommands;
      case 'file_read':
        // File reads are always allowed (for research)
        return true;
      case 'mcp_tool':
      case 'unknown':
        // Allow mcp_tool/unknown through to the permission dialog so the user
        // can decide.  Previously these were auto-denied for agents without
        // canEditCode/canRunCommands (e.g. LoreKeeper), which caused Copilot
        // to abort file-reading operations that used non-standard tool kinds.
        return true;
      default:
        return true;
    }
  }

  /**
   * Get a character-appropriate denial message for when an agent cannot perform an action
   */
  private getDenialMessage(agentId: AgentId, permissionType: PermissionRequest['type']): string {
    const messages = AGENT_DENIAL_MESSAGES[agentId];
    if (!messages) {
      return `This agent cannot perform ${permissionType} actions.`;
    }
    
    if (permissionType === 'file_write') {
      return messages.codeEdit || `This agent cannot edit code files.`;
    } else if (permissionType === 'shell_command') {
      return messages.command || `This agent cannot run shell commands.`;
    }
    
    // Default message for other types
    return `This agent cannot perform this type of action.`;
  }

  /**
   * Set agent definitions from merged configuration
   */
  setAgentDefinitions(definitions: Map<string, MergedAgentDefinition>): void {
    this.agentDefinitions = definitions;
  }

  /**
   * Check if Copilot CLI is available
   */
  async checkCopilotAvailable(): Promise<boolean> {
    if (this.copilotAvailable !== null) {
      return this.copilotAvailable;
    }

    console.log(`Checking Copilot CLI availability (path: ${this.copilotPath})...`);

    return new Promise((resolve) => {
      let resolved = false;
      let stdoutData = '';
      let stderrData = '';

      const check = spawn(this.copilotPath, ['--version'], {
        shell: true,
        windowsHide: true,
      });

      const resolveOnce = (available: boolean, reason: string) => {
        if (resolved) return;
        resolved = true;
        this.copilotAvailable = available;
        if (available) {
          console.log(`GitHub Copilot CLI is available (${reason})`);
        } else {
          console.log(`GitHub Copilot CLI not available (${reason})`);
        }
        resolve(available);
      };

      check.stdout?.on('data', (data) => {
        stdoutData += data.toString();
        console.log(`   stdout: ${data.toString().trim()}`);
        
        // Check for installation prompts - these indicate Copilot CLI is NOT installed
        const output = data.toString();
        if (output.includes('Install GitHub Copilot CLI') || 
            output.includes('Cannot find GitHub Copilot CLI')) {
          console.log('   Detected installation prompt - Copilot CLI is not installed');
          resolveOnce(false, 'installation prompt detected - CLI not installed');
          return;
        }
        
        // If we get valid version output, we can resolve immediately as available
        // This handles the case where stdout arrives before close event
        const outputLower = stdoutData.toLowerCase();
        // Only consider it valid if it has version-like output (numbers, dots)
        if ((outputLower.includes('copilot') || outputLower.includes('version')) && 
            /\d+\.\d+/.test(stdoutData)) {
          resolveOnce(true, 'ACP mode with permissions - version detected');
        }
      });

      check.stderr?.on('data', (data) => {
        stderrData += data.toString();
        console.log(`   stderr: ${data.toString().trim()}`);
      });

      check.on('error', (err) => {
        console.log(`GitHub Copilot CLI spawn error: ${err.message}`);
        resolveOnce(false, `spawn error: ${err.message}`);
      });

      check.on('close', (code, signal) => {
        // Check again for installation prompts in collected output
        if (stdoutData.includes('Install GitHub Copilot CLI') || 
            stdoutData.includes('Cannot find GitHub Copilot CLI')) {
          resolveOnce(false, 'installation prompt detected - CLI not installed');
          return;
        }
        
        const hasValidOutput = stdoutData.length > 0 && /\d+\.\d+/.test(stdoutData);
        if (code === 0 && hasValidOutput) {
          resolveOnce(true, 'ACP mode with permissions');
        } else {
          let reason = `exit code: ${code}`;
          if (signal) reason += `, signal: ${signal}`;
          if (stderrData) reason += `, stderr: ${stderrData.trim()}`;
          if (!hasValidOutput && stdoutData) reason += `, invalid stdout: ${stdoutData.slice(0, 100)}`;
          resolveOnce(false, reason);
        }
      });

      // Timeout after 10 seconds (increased from 5 for Windows shell startup)
      setTimeout(() => {
        if (resolved) return;
        
        // Check for installation prompts in collected output
        if (stdoutData.includes('Install GitHub Copilot CLI') || 
            stdoutData.includes('Cannot find GitHub Copilot CLI')) {
          check.kill();
          resolveOnce(false, 'installation prompt detected - CLI not installed');
          return;
        }
        
        // Even on timeout, check if we got valid version output
        if (stdoutData.length > 0) {
          const output = stdoutData.toLowerCase();
          if ((output.includes('copilot') || output.includes('version') || output.includes('github')) && 
              /\d+\.\d+/.test(stdoutData)) {
            resolveOnce(true, 'ACP mode with permissions - detected from partial output');
            return;
          }
        }
        
        check.kill();
        console.log('GitHub Copilot CLI check timed out after 10 seconds');
        resolveOnce(false, 'timeout after 10 seconds');
      }, 10000);
    });
  }

  /**
   * Check if Copilot CLI is authenticated/logged in
   * Checks Copilot CLI config, environment variables, and gh auth status (in that order)
   */
  async checkCopilotLoggedIn(): Promise<{ loggedIn: boolean; method?: string; error?: string }> {
    console.log('Checking Copilot CLI authentication status...');
    
    // 1. Check Copilot CLI's own config first (preferred — supports `copilot login`)
    try {
      const copilotConfigDir = process.env.COPILOT_CONFIG_DIR || join(homedir(), '.copilot');
      const copilotConfigPath = join(copilotConfigDir, 'config.json');
      
      if (existsSync(copilotConfigPath)) {
        const configContent = readFileSync(copilotConfigPath, 'utf-8');
        const config = JSON.parse(configContent);
        
        if (Array.isArray(config.logged_in_users) && config.logged_in_users.length > 0) {
          const user = config.logged_in_users[0];
          const loginName = user.login || 'unknown';
          console.log(`Authenticated via Copilot CLI login (user: ${loginName})`);
          return { loggedIn: true, method: `Copilot CLI (${loginName})` };
        }
        
        console.log('Copilot CLI config found but no logged_in_users');
      } else {
        console.log('No Copilot CLI config found at ' + copilotConfigPath);
      }
    } catch (err) {
      console.log(`Error reading Copilot CLI config: ${err instanceof Error ? err.message : err}`);
    }
    
    // 2. Check environment variables (fast)
    if (process.env.COPILOT_GITHUB_TOKEN) {
      console.log('Authenticated via COPILOT_GITHUB_TOKEN');
      return { loggedIn: true, method: 'COPILOT_GITHUB_TOKEN' };
    }
    
    if (process.env.GH_TOKEN) {
      console.log('Authenticated via GH_TOKEN');
      return { loggedIn: true, method: 'GH_TOKEN' };
    }
    
    if (process.env.GITHUB_TOKEN) {
      console.log('Authenticated via GITHUB_TOKEN');
      return { loggedIn: true, method: 'GITHUB_TOKEN' };
    }
    
    // 3. Fall back to GitHub CLI auth check
    return new Promise((resolve) => {
      let resolved = false;
      let stdoutData = '';
      let stderrData = '';
      
      const check = spawn('gh', ['auth', 'status'], {
        shell: true,
        windowsHide: true,
      });
      
      // Capture stdout to extract username info
      check.stdout?.on('data', (data) => {
        stdoutData += data.toString();
      });
      
      check.stderr?.on('data', (data) => {
        stderrData += data.toString();
      });
      
      const resolveOnce = (loggedIn: boolean, method?: string, error?: string) => {
        if (resolved) return;
        resolved = true;
        
        if (loggedIn) {
          console.log(`Authenticated via ${method}`);
          // Log the full auth status for debugging user issues
          const fullOutput = (stdoutData + stderrData).trim();
          if (fullOutput) {
            console.log('GitHub CLI auth details:');
            fullOutput.split('\n').forEach(line => {
              console.log(`  ${line}`);
              // Extract and highlight the username if present
              const userMatch = line.match(/Logged in to github\.com as (\S+)/i);
              if (userMatch) {
                console.log(`\n👤 Active GitHub account: ${userMatch[1]}`);
                console.log('   If you have multiple accounts and this is not the one with Copilot access,');
                console.log('   run: gh auth logout && gh auth login\n');
              }
            });
          }
        } else {
          console.log(`Not authenticated: ${error || 'unknown reason'}`);
        }
        
        resolve({ loggedIn, method, error });
      };
      
      check.on('close', (code) => {
        if (code === 0) {
          resolveOnce(true, 'GitHub CLI (gh auth)');
        } else {
          resolveOnce(false, undefined, 'No authentication found. To authenticate:\n' +
            '  1. Run `copilot` in your terminal and use the `/login` command, OR\n' +
            '  2. Set GITHUB_TOKEN, GH_TOKEN, or COPILOT_GITHUB_TOKEN environment variable, OR\n' +
            '  3. Run `gh auth login` to authenticate with GitHub CLI');
        }
      });
      
      check.on('error', (err) => {
        // If gh command doesn't exist, that's okay - user might be using tokens or copilot login
        console.log(`   gh command not available: ${err.message}`);
        resolveOnce(false, undefined, 'No authentication found. To authenticate:\n' +
          '  1. Run `copilot` in your terminal and use the `/login` command, OR\n' +
          '  2. Set GITHUB_TOKEN, GH_TOKEN, or COPILOT_GITHUB_TOKEN environment variable');
      });
      
      // Timeout after 5 seconds
      setTimeout(() => {
        if (resolved) return;
        check.kill();
        resolveOnce(false, undefined, 'Authentication check timed out');
      }, 5000);
    });
  }

  /**
   * Format permission parameters into a human-readable description
   * ACP SDK uses options array with kind, name, and optionId
   * The actual action details are in params.toolCall
   */
  private formatPermissionDescription(params: acp.RequestPermissionRequest): PermissionRequest {
    const id = randomUUID();
    const options = params.options || [];
    const toolCall = params.toolCall;

    // Convert ACP options to our format
    const formattedOptions = options.map(o => ({
      kind: o.kind as 'allow_once' | 'allow_always' | 'deny' | 'custom',
      name: o.name,
      optionId: o.optionId,
    }));
    
    // Extract the title from toolCall - this describes what's actually being done
    const title = toolCall?.title || 'Unknown action';
    const toolKind = toolCall?.kind || 'other';
    const rawInput = toolCall?.rawInput as Record<string, unknown> | undefined;
    
    // Try to extract command/path from rawInput if available
    const command = rawInput?.command as string | undefined
      || rawInput?.cmd as string | undefined
      || rawInput?.script as string | undefined;
    const path = rawInput?.path as string | undefined
      || rawInput?.file as string | undefined
      || rawInput?.filePath as string | undefined;
    const toolName = rawInput?.tool as string | undefined
      || rawInput?.name as string | undefined;
    
    // Determine permission type based on toolKind
    let permissionType: 'shell_command' | 'file_read' | 'file_write' | 'mcp_tool' | 'unknown';
    
    switch (toolKind) {
      case 'execute':
        permissionType = 'shell_command';
        break;
      case 'read':
        permissionType = 'file_read';
        break;
      case 'edit':
      case 'delete':
      case 'move':
        permissionType = 'file_write';
        break;
      default:
        // Try to infer from title
        const titleLower = title.toLowerCase();
        if (titleLower.includes('run') || titleLower.includes('command') || titleLower.includes('execute')) {
          permissionType = 'shell_command';
        } else if (titleLower.includes('read') || titleLower.includes('view')) {
          permissionType = 'file_read';
        } else if (titleLower.includes('write') || titleLower.includes('edit') || titleLower.includes('create')) {
          permissionType = 'file_write';
        } else if (titleLower.includes('tool') || titleLower.includes('mcp')) {
          permissionType = 'mcp_tool';
        } else {
          permissionType = 'unknown';
        }
    }

    return {
      id,
      agentId: 'lorekeeper', // Default to 'lorekeeper'; callers MUST override this if a different agent initiated the request.
      type: permissionType,
      description: title,
      command: command || (permissionType === 'shell_command' ? title : undefined),
      path: path,
      toolName: toolName || (permissionType === 'mcp_tool' ? title : undefined),
      timestamp: new Date(),
      options: formattedOptions,
    };
  }

  /**
   * Resolve a pending permission request
   * ACP SDK expects outcome to be "cancelled" or "selected" with optionId
   */
  resolvePermission(permissionId: string, outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled', editedInput?: string): boolean {
    const pending = this.pendingPermissions.get(permissionId);
    if (!pending) {
      console.warn(`No pending permission found for id: ${permissionId}`);
      return false;
    }

    // Clear the timeout
    clearTimeout(pending.timeoutId);

    // Map our outcomes to ACP's format
    // ACP expects: { outcome: "cancelled" } or { outcome: "selected", optionId: string }
    let acpOutcome: acp.RequestPermissionOutcome;
    const options = pending.params.options || [];

    if (outcome === 'cancelled' || outcome === 'denied') {
      // Both cancelled and denied map to ACP's cancelled
      acpOutcome = { outcome: 'cancelled' };
    } else if (outcome === 'approved_session') {
      // approved_session - select "allow_always" option, falling back to "allow_once"
      const allowAlwaysOption = options.find(o => o.kind === 'allow_always');
      const allowOnceOption = options.find(o => o.kind === 'allow_once');
      const allowOption = allowAlwaysOption || allowOnceOption;

      if (allowOption) {
        acpOutcome = { outcome: 'selected', optionId: allowOption.optionId };
      } else {
        console.warn(`Permission ${permissionId}: no allow option for approved_session, falling back to cancelled`);
        acpOutcome = { outcome: 'cancelled' };
      }
    } else {
      // approved (once) - select "allow_once" option, falling back to "allow_always"
      const allowOnceOption = options.find(o => o.kind === 'allow_once');
      const allowAlwaysOption = options.find(o => o.kind === 'allow_always');
      const allowOption = allowOnceOption || allowAlwaysOption;

      if (allowOption) {
        acpOutcome = { outcome: 'selected', optionId: allowOption.optionId };
      } else {
        console.warn(`Permission ${permissionId}: no allow option for approved, falling back to cancelled`);
        acpOutcome = { outcome: 'cancelled' };
      }
    }

    pending.resolve({ outcome: acpOutcome });
    this.pendingPermissions.delete(permissionId);

    console.log(`Permission ${permissionId} resolved: ${outcome} -> ACP ${acpOutcome.outcome}${editedInput ? ` (edited: ${editedInput})` : ''}`);
    
    // Emit event for logging/audit
    this.emit('permission-resolved', {
      id: permissionId,
      agentId: pending.agentId,
      outcome,
      editedInput,
      timestamp: new Date(),
    });

    return true;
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
        onChunkCallback: null,
        messageBuffer: '',
        activeToolCalls: 0,
      };
      this.sessions.set(agentId, session);
    }

    if (!session.connection || !session.sessionId) {
      await this.initializeACPConnection(session);
    }
    
    return session;
  }

  /**
   * Initialize ACP connection for a session with full permission support
   */
  private async initializeACPConnection(session: ACPSession): Promise<void> {
    const copilotProcess = spawn(this.copilotPath, ['--acp', '--stdio'], {
      stdio: ['pipe', 'pipe', 'pipe'],  // Capture stderr instead of inheriting
      shell: true,
      cwd: this.workingDirectory,
    });

    if (!copilotProcess.stdin || !copilotProcess.stdout) {
      throw new Error('Failed to start Copilot ACP process with piped stdio.');
    }

    session.process = copilotProcess;
    
    // Create a flag to handle early detection of installation prompts.
    // IMPORTANT: This listener is removed once the ACP connection handshake
    // succeeds.  If left active, it will false-positive on tool output that
    // happens to contain the sentinel strings (e.g. Copilot reading the
    // source code of this very file).
    let installationPromptDetected = false;
    
    // Monitor stdout for installation prompts before ACP parsing
    const stdoutListener = (data: Buffer) => {
      if (installationPromptDetected) return; // Prevent duplicate processing
      
      const text = data.toString();
      
      // Detect installation prompts early
      if (text.includes('Install GitHub Copilot CLI') ||
          text.includes('Cannot find GitHub Copilot CLI')) {
        console.error('GitHub Copilot CLI is not installed - detected installation prompt');
        installationPromptDetected = true;
        copilotProcess.stdout.removeListener('data', stdoutListener); // Remove listener to prevent duplicates
        copilotProcess.kill();
      }
    };
    
    copilotProcess.stdout.on('data', stdoutListener);

    const output = Writable.toWeb(copilotProcess.stdin) as WritableStream<Uint8Array>;
    const input = Readable.toWeb(copilotProcess.stdout) as ReadableStream<Uint8Array>;
    
    // Check if installation prompt was detected before creating stream
    if (installationPromptDetected) {
      throw new Error('Copilot CLI not installed - installation prompt detected');
    }
    
    let stream;
    try {
      stream = acp.ndJsonStream(output, input);
    } catch (error) {
      copilotProcess.kill();
      console.error('Failed to create ACP stream:', error);
      if (installationPromptDetected) {
        throw new Error('Copilot CLI not installed');
      }
      throw error;
    }

    // Handle stderr - capture tool errors without interrupting terminal display
    // These are non-fatal errors (like ripgrep file not found) that Copilot handles internally
    // We log them for debugging but don't display to the user terminal
    if (copilotProcess.stderr) {
      copilotProcess.stderr.on('data', (data: Buffer) => {
        const stderrText = data.toString().trim();
        if (stderrText) {
          // Log stderr for debugging purposes
          // Tool errors here are typically non-fatal (missing files, etc.) that Copilot continues past
          console.log(`[${session.agentId}] stderr: ${stderrText}`);
          
          // Emit event for potential UI handling (optional)
          this.emit('stderr', {
            agentId: session.agentId,
            message: stderrText,
          });
        }
      });
    }

    // Create ACP client with full permission and session update handling
    const client: acp.Client = {
      /**
       * Handle permission requests from Copilot
       * This is called when Copilot wants to run a command, read a file, etc.
       * ACP SDK uses RequestPermissionRequest (with options array and toolCall) and RequestPermissionResponse
       */
      requestPermission: async (params: acp.RequestPermissionRequest): Promise<acp.RequestPermissionResponse> => {
        const permissionRequest = this.formatPermissionDescription(params);
        permissionRequest.agentId = session.agentId;

        console.log(`Permission requested for ${session.agentId}: ${permissionRequest.type}`);
        console.log(`   Title: ${params.toolCall?.title}`);
        console.log(`   Kind: ${params.toolCall?.kind}`);
        console.log(`   Description: ${permissionRequest.description}`);
        console.log(`   Command: ${permissionRequest.command || 'N/A'}`);
        console.log(`   Path: ${permissionRequest.path || 'N/A'}`);
        console.log(`   Options: ${params.options?.map(o => o.name).join(', ')}`);

        // Check if agent has permission for this action
        // Pass description for context-aware exceptions (e.g., blacksmith PR creation)
        if (!this.isPermissionAllowed(session.agentId, permissionRequest.type, permissionRequest.description)) {
          console.log(`Permission auto-denied for ${session.agentId}: ${permissionRequest.type}`);

          // Get the character-appropriate denial message
          const denialMessage = this.getDenialMessage(session.agentId, permissionRequest.type);
          
          // Stream the denial message to the terminal so the user sees feedback
          if (session.onChunkCallback) {
            session.onChunkCallback('\n' + denialMessage + '\n');
          }
          
          // Emit a denied event for the frontend (for additional UI handling if needed)
          this.emit('permission-denied', {
            id: permissionRequest.id,
            agentId: session.agentId,
            type: permissionRequest.type,
            description: permissionRequest.description,
            reason: denialMessage,
            timestamp: new Date(),
          });
          
          // Auto-deny by returning cancelled outcome
          return { outcome: { outcome: 'cancelled' } };
        }

        // Create a promise that will be resolved when user responds
        return new Promise((resolve) => {
          // Set up timeout for auto-cancel
          const timeoutId = setTimeout(() => {
            console.log(`Permission ${permissionRequest.id} timed out after ${this.permissionTimeoutMs}ms`);
            this.pendingPermissions.delete(permissionRequest.id);
            resolve({ outcome: { outcome: 'cancelled' } });
            
            // Emit timeout event
            this.emit('permission-timeout', {
              id: permissionRequest.id,
              agentId: session.agentId,
            });
          }, this.permissionTimeoutMs);

          // Store the pending permission
          this.pendingPermissions.set(permissionRequest.id, {
            id: permissionRequest.id,
            agentId: session.agentId,
            params,
            resolve,
            timestamp: new Date(),
            timeoutId,
          });

          // Emit permission request to be forwarded to frontend
          this.emit('permission-request', permissionRequest);
        });
      },

      /**
       * Handle session updates from Copilot
       * This receives text chunks, tool events, and other updates
       * ACP SDK uses SessionNotification with update: SessionUpdate
       */
      sessionUpdate: async (params: acp.SessionNotification): Promise<void> => {
        const update = params.update as ACPSessionUpdate;
        const updateType = update.sessionUpdate;
        
        // Only log non-chunk session updates to reduce noise
        // Chunk types fire very frequently and flood the logs
        if (updateType !== 'agent_message_chunk' && updateType !== 'agent_thought_chunk') {
          console.log(`SESSION_UPDATE type: ${updateType}`);
        }

        switch (updateType) {
          case 'agent_message_chunk': {
            const chunk = update as ACPAgentMessageChunk;
            if (chunk.content?.type === 'text') {
              const text = chunk.content.text;
              
              // Send chunks immediately as they arrive for natural streaming experience
              // Buffer them as well for conversation history
              session.messageBuffer += text;
              
              // Send chunk to client immediately if callback is available
              if (session.onChunkCallback) {
                session.onChunkCallback(text);
              }
            }
            break;
          }

          case 'tool_call_start': {
            const toolStart = update as ACPToolCallStart;
            
            // Before incrementing tool count, check if we have buffered content
            // If we do, this is an "intermediate message" that's complete
            // (the agent finished a thought before starting a tool)
            console.log(`Tool_call_start, checking buffer: ${session.messageBuffer.length} chars`);
            if (session.messageBuffer.trim()) {
              // Emit the buffered content as an intermediate message
              console.log(`EMITTING INTERMEDIATE MESSAGE (tool_call_start): "${session.messageBuffer.slice(0, 60)}..."`);
              this.emit('intermediate-message', {
                agentId: session.agentId,
                content: session.messageBuffer,
              });
              session.messageBuffer = ''; // Clear the buffer
            }
            
            session.activeToolCalls++;
            console.log(`Tool started: ${toolStart.toolName || 'unknown'} (active: ${session.activeToolCalls})`);
            // Emit tool-start event - frontend will display in spinner status
            this.emit('tool-start', {
              agentId: session.agentId,
              tool: toolStart.toolName || 'unknown',
              callId: toolStart.callId,
              rawInput: undefined,
            });
            break;
          }

          case 'tool_call_output': {
            const toolOutput = update as ACPToolCallOutput;
            console.log(`Tool output received`);
            
            // Don't stream tool output to terminal - it's too verbose
            // The agent will summarize results in their response
            // Only emit event for tracking purposes
            this.emit('tool-output', {
              agentId: session.agentId,
              output: toolOutput.output,
              callId: toolOutput.callId,
            });
            break;
          }

          case 'tool_call_end': {
            const toolEnd = update as ACPToolCallEnd;
            session.activeToolCalls = Math.max(0, session.activeToolCalls - 1);
            console.log(`Tool ended (callId: ${toolEnd.callId}, active: ${session.activeToolCalls})`);
            this.emit('tool-end', {
              agentId: session.agentId,
              callId: toolEnd.callId,
            });
            break;
          }

          case 'tool_call_error': {
            const errorUpdate = update as any;
            console.error(`Tool error: ${errorUpdate.error}`);
            
            // Don't stream tool errors into the agent's message buffer —
            // they are already surfaced via the 'tool-error' event which
            // the client renders as a separate chat bubble.
            
            this.emit('tool-error', {
              agentId: session.agentId,
              error: errorUpdate.error,
              callId: errorUpdate.callId,
            });
            break;
          }

          case 'agent_thought_chunk': {
            // Agent thought chunks are transient thinking text - emit for UI display
            // These show brief status updates in the spinner area
            const content = (update as any).content;
            if (content?.type === 'text' && content.text) {
              this.emit('thought-chunk', {
                agentId: session.agentId,
                text: content.text,
              });
            }
            break;
          }

          case 'tool_call': {
            // New ACP tool_call update - sent when a tool is pending/starting
            const toolCall = update as ACPToolCall;
            const toolName = toolCall.title || toolCall.kind || 'unknown tool';
            
            if (toolCall.status === 'pending') {
              // Before incrementing tool count, check if we have buffered content
              // If we do, this is an "intermediate message" that's complete
              console.log(`Tool starting, checking buffer: ${session.messageBuffer.length} chars, hasCallback: ${!!session.onChunkCallback}`);
              if (session.messageBuffer.trim()) {
                console.log(`EMITTING INTERMEDIATE MESSAGE: "${session.messageBuffer.slice(0, 60)}..."`);
                this.emit('intermediate-message', {
                  agentId: session.agentId,
                  content: session.messageBuffer,
                });
                session.messageBuffer = ''; // Clear the buffer
              }
              
              // Tool is starting - increment counter
              session.activeToolCalls++;
              console.log(`Tool call: ${toolName} (status: ${toolCall.status}, active: ${session.activeToolCalls})`);
              // The frontend will display this in the spinner status line
              this.emit('tool-start', {
                agentId: session.agentId,
                tool: toolName,
                callId: toolCall.toolCallId,
                rawInput: toolCall.rawInput,
              });
            } else {
              console.log(`Tool call: ${toolName} (status: ${toolCall.status}, active: ${session.activeToolCalls})`);
            }
            break;
          }

          case 'tool_call_update': {
            // New ACP tool_call_update - sent when a tool produces output or completes
            const toolUpdate = update as ACPToolCallUpdate;
            console.log(`Tool call update (status: ${toolUpdate.status}, callId: ${toolUpdate.toolCallId})`);
            
            // Extract output content for events (but don't display in terminal)
            let outputText = '';
            if (toolUpdate.content && toolUpdate.content.length > 0) {
              for (const item of toolUpdate.content) {
                if (item.type === 'content' && item.content?.type === 'text') {
                  outputText += item.content.text;
                }
              }
            } else if (toolUpdate.rawOutput?.content) {
              outputText = toolUpdate.rawOutput.content;
            } else if (toolUpdate.rawOutput?.message) {
              outputText = toolUpdate.rawOutput.message;
            }
            
            if (toolUpdate.status === 'completed') {
              // Tool completed successfully - decrement counter
              session.activeToolCalls = Math.max(0, session.activeToolCalls - 1);
              console.log(`Tool completed (active: ${session.activeToolCalls})`);
              
              // The agent will summarize results in their response
              this.emit('tool-output', {
                agentId: session.agentId,
                output: outputText,
                callId: toolUpdate.toolCallId,
              });
              
              this.emit('tool-end', {
                agentId: session.agentId,
                callId: toolUpdate.toolCallId,
              });
            } else if (toolUpdate.status === 'failed') {
              // Tool failed - decrement counter
              session.activeToolCalls = Math.max(0, session.activeToolCalls - 1);
              console.log(`Tool failed (active: ${session.activeToolCalls})`);
              
              const errorMessage = toolUpdate.rawOutput?.message || 'Tool execution failed';
              console.error(`Tool failed: ${errorMessage}`);
              
              // Don't stream tool failure text into the agent's message buffer —
              // it is already surfaced via the 'tool-error' event which the client
              // renders as a separate chat bubble.
              
              this.emit('tool-error', {
                agentId: session.agentId,
                error: errorMessage,
                callId: toolUpdate.toolCallId,
              });
            } else if (toolUpdate.status === 'running' && outputText) {
              // Streaming output while running - don't show intermediate output
              // The agent will summarize the results in their response
              this.emit('tool-output', {
                agentId: session.agentId,
                output: outputText,
                callId: toolUpdate.toolCallId,
              });
            }
            break;
          }

          default:
            // Log unknown update types for debugging
            console.log(`Session update: ${updateType}`, JSON.stringify(update).slice(0, 200));
        }
      },
    };

    const connection = new acp.ClientSideConnection((_agent) => client, stream);

    try {
      await connection.initialize({
        protocolVersion: acp.PROTOCOL_VERSION,
        clientCapabilities: {},
      });

      const sessionResult = await connection.newSession({
        cwd: this.workingDirectory,
        mcpServers: [],
      });

      session.connection = connection;
      session.sessionId = sessionResult.sessionId;

      // Select the model for this session
      // The Copilot CLI may default to a model that the backend no longer supports,
      // so we explicitly set a known working model after session creation.
      const modelState = (sessionResult as any).models;
      if (modelState) {
        const availableModels: Array<{ modelId: string; name: string }> = modelState.availableModels || [];
        const currentModel = modelState.currentModelId;
        console.log(`ACP session ${session.agentId} - default model: ${currentModel}, available: ${availableModels.map(m => m.modelId).join(', ')}`);

        // Determine desired model: env var override > preferred model list > current default
        const desiredModel = process.env.COPILOT_MODEL;
        // Preferred models: find the latest Claude Opus version available, then fall back to others
        // Sort available claude-opus models by version descending to pick the latest
        const claudeOpusModels = availableModels
          .filter(m => m.modelId.startsWith('claude-opus'))
          .map(m => m.modelId)
          .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
        const preferredModels = [...claudeOpusModels, 'gpt-4.1', 'gpt-5-mini'];
        const availableIds = new Set(availableModels.map(m => m.modelId));

        let targetModel: string | null = null;
        if (desiredModel && availableIds.has(desiredModel)) {
          targetModel = desiredModel;
        } else if (desiredModel) {
          console.warn(`COPILOT_MODEL="${desiredModel}" is not in the available models list. Falling back to preferred model.`);
        }

        if (!targetModel) {
          targetModel = preferredModels.find(m => availableIds.has(m)) || null;
        }

        if (targetModel && targetModel !== currentModel) {
          try {
            await connection.unstable_setSessionModel({
              sessionId: session.sessionId!,
              modelId: targetModel,
            });
            console.log(`ACP session ${session.agentId} - model switched: ${currentModel} → ${targetModel}`);
          } catch (modelError) {
            console.error(`Failed to set model to ${targetModel} for ${session.agentId}:`, modelError);
            console.log(`Continuing with default model: ${currentModel}`);
            
            // Provide helpful guidance if model switching failed
            console.log('\n⚠️  MODEL SELECTION ISSUE DETECTED');
            console.log('If you have multiple GitHub accounts signed into the Copilot CLI,');
            console.log('the default account may not have access to the latest models.');
            console.log('\nTo resolve this:');
            console.log('1. Check which account is active: gh auth status');
            console.log('2. Log out and log in with the correct account:');
            console.log('   - gh auth logout');
            console.log('   - gh auth login');
            console.log('3. On Windows, you can also remove credentials via Windows Credential Manager');
            console.log('   (search for "GitHub" credentials and remove unwanted ones)');
            console.log('4. Restart Storm the Keep after switching accounts\n');
          }
        } else if (targetModel) {
          console.log(`ACP session ${session.agentId} - already using preferred model: ${currentModel}`);
        } else {
          console.log(`ACP session ${session.agentId} - no preferred model available, using default: ${currentModel}`);
          
          // Warn if no preferred models are available at all
          if (claudeOpusModels.length === 0 && !availableIds.has('gpt-4.1') && !availableIds.has('gpt-5-mini')) {
            console.log('\n⚠️  MODEL ACCESS WARNING');
            console.log('None of the preferred models (Claude Opus, GPT-4.1, GPT-5-mini) are available.');
            console.log('This may indicate the current GitHub account does not have access to premium models.');
            console.log('\nIf you have multiple GitHub accounts:');
            console.log('1. Check which account is active: gh auth status');
            console.log('2. Switch to an account with Copilot premium access');
            console.log('3. See instructions above for switching accounts\n');
          }
        }
      }

      // Remove the installation prompt listener now that the ACP handshake
      // succeeded.  Leaving it active causes false-positives when Copilot
      // reads files whose content happens to contain the sentinel strings
      // (e.g. this very source file).
      copilotProcess.stdout?.removeListener('data', stdoutListener);
      
      console.log(`ACP session created for agent: ${session.agentId} (with permission support)`);
    } catch (error) {
      // Clean up the process on error
      copilotProcess.kill();
      session.process = null;
      session.connection = null;
      session.sessionId = null;
      
      console.error(`Failed to initialize ACP connection for ${session.agentId}:`, error);
      
      // Check if this indicates Copilot CLI is not properly installed
      const isCopilotNotInstalled = installationPromptDetected || 
        (error instanceof Error && (
          error.message.includes('installation prompt') ||
          error.message.includes('Copilot CLI not installed')
        ));
      
      const isJsonParseError = error instanceof SyntaxError || 
        (error instanceof Error && (
          error.message.includes('JSON') || 
          error.message.includes('Unexpected token') ||
          error.message.includes('not valid JSON')
        ));
      
      if (isCopilotNotInstalled || isJsonParseError) {
        throw new Error('Copilot CLI not installed or not responding properly');
      }
      
      throw error;
    }

    copilotProcess.on('exit', (code) => {
      console.log(`ACP process exited for agent: ${session.agentId} (code: ${code})`);
      session.process = null;
      session.connection = null;
      session.sessionId = null;
    });

    copilotProcess.on('error', (error) => {
      console.error(`ACP process error for ${session.agentId}:`, error);
      this.emit('process-error', {
        agentId: session.agentId,
        error: error.message,
      });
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
    onError: (error: Error) => void,
    questContext?: QuestContext | null
  ): Promise<void> {
    console.log(`[${this.instanceId}] sendMessage called for ${agentId}: "${message.slice(0, 50)}..."`);
    const available = await this.checkCopilotAvailable();
    console.log(`   [${this.instanceId}] Copilot available: ${available}, cached value: ${this.copilotAvailable}`);
    if (!available) {
      console.log(`   [${this.instanceId}] Falling back to simulation`);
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
      session.onChunkCallback = onChunk;
      // Reset message buffer and results flag for new request
      session.messageBuffer = '';
      session.activeToolCalls = 0;

      // Build the full prompt with system context and conversation history
      const fullPrompt = this.buildPromptWithContext(session, message, questContext);

      // Send prompt via ACP - this may trigger permission requests
      const promptResult = await session.connection!.prompt({
        sessionId: session.sessionId!,
        prompt: [{ type: 'text', text: fullPrompt }],
      });

      // All chunks have been sent as they arrived
      // messageBuffer contains the full response for conversation history
      const fullResponse = session.messageBuffer;
      
      session.onChunkCallback = null;
      session.isProcessing = false;

      // Add to conversation history (use the actual buffered response, not a placeholder)
      session.conversationHistory.push(
        { role: 'user', content: message },
        { role: 'assistant', content: fullResponse || '(empty response)' }
      );

      if (promptResult.stopReason !== 'end_turn') {
        console.log(`Prompt finished with stopReason=${promptResult.stopReason}`);
      }

      onComplete();

    } catch (error) {
      console.error(`ACP error for ${agentId}:`, error instanceof Error ? error.message : error);
      
      const session = this.sessions.get(agentId);
      if (session) {
        session.isProcessing = false;
        session.onChunkCallback = null;
      }
      
      // Check if this is a model-related error
      // Wrap in try-catch to handle any issues with error message extraction
      try {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const lowerErrorMessage = errorMessage.toLowerCase();
        
        // Be more specific about model errors to reduce false positives
        // Look for combinations that indicate model access issues
        const hasModelKeyword = lowerErrorMessage.includes('model');
        const hasAccessKeyword = lowerErrorMessage.includes('unsupported') || 
                                 lowerErrorMessage.includes('not available') ||
                                 lowerErrorMessage.includes('not found') ||
                                 lowerErrorMessage.includes('access denied') ||
                                 lowerErrorMessage.includes('permission');
        const isModelError = hasModelKeyword && hasAccessKeyword;
        
        if (isModelError) {
          console.log('\n⚠️  POSSIBLE MODEL ACCESS ISSUE');
          console.log('This error may indicate the current GitHub account does not have access to the requested model.');
          console.log('\nIf you have multiple GitHub accounts signed into Copilot CLI:');
          console.log('1. Check which account is currently active: gh auth status');
          console.log('2. Ensure the active account has access to premium Copilot models');
          console.log('3. To switch accounts:');
          console.log('   - gh auth logout');
          console.log('   - gh auth login');
          console.log('4. On Windows, remove extra credentials via Windows Credential Manager');
          console.log('   (Search for "Credential Manager", find "GitHub" credentials, remove unwanted ones)');
          console.log('5. Restart Storm the Keep after switching accounts\n');
        }
      } catch (analysisError) {
        // If we can't analyze the error message, just skip the enhanced guidance
        // This is a defensive catch to prevent errors during error handling
        console.log('Unable to analyze error for model access issues:', 
                   analysisError instanceof Error ? analysisError.message : 'unknown error');
      }
      
      onError(error as Error);
    }
  }

  /**
   * Send a verification prompt to the LLM without it appearing in the agent's
   * conversation history or chat log.  Uses the same ACP session but does NOT
   * stream output to the frontend — the response is collected internally and
   * returned as a string.
   *
   * This is used for quest-objective verification: after the agent finishes
   * responding, we silently ask the LLM whether any chat objectives were met.
   */
  async sendVerificationPrompt(
    agentId: AgentId,
    verificationPrompt: string
  ): Promise<string> {
    const available = await this.checkCopilotAvailable();
    if (!available) {
      console.log('[Verification] Copilot not available, skipping LLM verification');
      return '[]';
    }

    try {
      const session = await this.getOrCreateACPSession(agentId);

      // Wait if the session is currently processing (the main response)
      // This shouldn't normally happen since we call this AFTER sendMessage completes
      if (session.isProcessing) {
        console.log('[Verification] Session busy, skipping verification');
        return '[]';
      }

      session.isProcessing = true;
      // Capture output internally — do NOT call the chunk callback
      let verificationResponse = '';
      session.onChunkCallback = null;
      session.messageBuffer = '';
      session.activeToolCalls = 0;

      console.log(`[Verification] Sending verification prompt for ${agentId}...`);

      const promptResult = await session.connection!.prompt({
        sessionId: session.sessionId!,
        prompt: [{ type: 'text', text: verificationPrompt }],
      });

      // Collect any buffered response
      verificationResponse = session.messageBuffer;
      session.messageBuffer = '';
      session.onChunkCallback = null;
      session.isProcessing = false;

      // Do NOT add to conversation history — this is an internal check

      console.log(`[Verification] Response: ${verificationResponse.slice(0, 200)}`);

      if (promptResult.stopReason !== 'end_turn') {
        console.log(`[Verification] Prompt finished with stopReason=${promptResult.stopReason}`);
      }

      return verificationResponse;
    } catch (error) {
      console.error('[Verification] ACP error during verification:', error);

      const session = this.sessions.get(agentId);
      if (session) {
        session.isProcessing = false;
        session.onChunkCallback = null;
      }

      return '[]';
    }
  }

  /**
   * Build prompt with conversation context
   */
  private buildPromptWithContext(session: ACPSession, message: string, questContext?: QuestContext | null): string {
    const contextLines: string[] = [
      '# System Context',
      session.systemPrompt,
      '',
    ];

    // ✨ NEW: Quest context injection
    if (questContext) {
      contextLines.push('## Current Quest Context');
      contextLines.push(`Quest: ${questContext.title}`);
      contextLines.push(`Description: ${questContext.description}`);
      contextLines.push('');
      contextLines.push('Objectives:');
      questContext.objectives.forEach(obj => {
        const status = obj.completed ? '✅' : '⬜';
        contextLines.push(`  ${status} ${obj.description}`);
      });
      contextLines.push('');
      
      if (questContext.hints && questContext.hints.length > 0) {
        contextLines.push('Available Hints:');
        questContext.hints.forEach((hint, i) => {
          contextLines.push(`  ${i + 1}. ${hint}`);
        });
        contextLines.push('');
      }
    }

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
   */
  private simulateResponse(
    agentId: AgentId,
    message: string,
    onChunk: (chunk: string) => void,
    onComplete: () => void
  ): void {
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
        onChunkCallback: null,
        messageBuffer: '',
        activeToolCalls: 0,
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
      `Once installed, the CLI will use the ACP protocol for full terminal integration!`;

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
   */
  async initializeSession(agentId: AgentId): Promise<boolean> {
    try {
      const available = await this.checkCopilotAvailable();
      if (!available) {
        return true;
      }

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
    console.log(`Cancelling processing for ${agentId}`);
    const session = this.sessions.get(agentId);
    if (session) {
      session.isProcessing = false;
      session.onChunkCallback = null;

      if (session.process) {
        session.process.kill('SIGTERM');
        session.process = null;
        session.connection = null;
        session.sessionId = null;
      }
    }

    // Also cancel any pending permissions for this agent
    for (const [permissionId, pending] of this.pendingPermissions) {
      if (pending.agentId === agentId) {
        clearTimeout(pending.timeoutId);
        pending.resolve({ outcome: { outcome: 'cancelled' } });
        this.pendingPermissions.delete(permissionId);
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
   * Get all pending permissions (for debugging/UI)
   * ACP SDK uses options array instead of permission property
   */
  getPendingPermissions(): PermissionRequest[] {
    return Array.from(this.pendingPermissions.values()).map(p => {
      // Extract description from the first allow option
      const options = p.params.options || [];
      const allowOption = options.find(o => o.kind === 'allow_once' || o.kind === 'allow_always');
      const description = allowOption?.name || `Permission with ${options.length} options`;
      
      return {
        id: p.id,
        agentId: p.agentId,
        type: 'unknown' as const,
        description,
        timestamp: p.timestamp,
      };
    });
  }

  /**
   * Cleanup all sessions
   */
  cleanup(): void {
    // Cancel all pending permissions
    for (const [_permissionId, pending] of this.pendingPermissions) {
      clearTimeout(pending.timeoutId);
      pending.resolve({ outcome: { outcome: 'cancelled' } });
    }
    this.pendingPermissions.clear();

    // Cleanup all sessions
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
