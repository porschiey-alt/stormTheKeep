import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { simpleGit, SimpleGit } from 'simple-git';
import { loadAllQuests, unwrapProgress } from '../utils/questContext.js';
import { readProgress } from '../utils/progressPath.js';

const execAsync = promisify(exec);

export const verifyRouter = Router();

interface VerificationRequest {
  questId: string;
  objectiveId?: string;
  verification: {
    type: 'manual' | 'file' | 'command' | 'git' | 'env' | 'composite' | 'chat';
    config: unknown;
  };
}

interface VerificationResult {
  success: boolean;
  message: string;
  details?: string;
  error?: string;
}

// POST /api/verify - Verify quest completion
verifyRouter.post('/', async (req, res) => {
  const { questId, objectiveId, verification } = req.body as VerificationRequest;

  try {
    // For quest-level manual verification, check chat objectives first
    if (verification.type === 'manual' && questId && !objectiveId) {
      const chatCheck = await checkChatObjectivesComplete(questId);
      if (!chatCheck.success) {
        res.json(chatCheck);
        return;
      }
    }

    const result = await runVerification(verification);
    res.json(result);
  } catch (error) {
    res.json({
      success: false,
      message: 'Verification failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Check that all non-optional chat-type objectives are complete before
 * allowing a quest-level manual verification to succeed.
 */
async function checkChatObjectivesComplete(questId: string): Promise<VerificationResult> {
  const allQuests = await loadAllQuests();
  const quest = allQuests.find(q => q.id === questId);

  if (!quest) {
    // Quest not found — don't block, let normal verification handle it
    return { success: true, message: 'Quest not found, skipping chat check' };
  }

  // Find non-optional chat-type objectives
  const chatObjectives = quest.objectives.filter(
    obj => obj.verification.type === 'chat' && !obj.optional
  );

  if (chatObjectives.length === 0) {
    // No chat objectives to enforce
    return { success: true, message: 'No chat objectives to check' };
  }

  // Load player progress
  const raw = await readProgress();
  if (!raw) {
    return {
      success: false,
      message: 'Complete all chat objectives before finishing this quest. Chat with the agent to make progress.',
    };
  }

  const progress = unwrapProgress(raw);
  if (!progress || !progress.quests) {
    return {
      success: false,
      message: 'Complete all chat objectives before finishing this quest. Chat with the agent to make progress.',
    };
  }

  const questProgress = progress.quests.progress?.[questId];
  const objectiveProgress = questProgress?.objectiveProgress || {};

  const incompleteChatObjectives = chatObjectives.filter(
    obj => !objectiveProgress[obj.id]
  );

  if (incompleteChatObjectives.length > 0) {
    const descriptions = incompleteChatObjectives.map(obj => obj.description).join(', ');
    return {
      success: false,
      message: `Complete all chat objectives before finishing this quest. Remaining: ${descriptions}`,
    };
  }

  return { success: true, message: 'All chat objectives complete' };
}

async function runVerification(verification: VerificationRequest['verification']): Promise<VerificationResult> {
  switch (verification.type) {
    case 'manual':
      return verifyManual(verification.config as ManualConfig);
    case 'file':
      return verifyFile(verification.config as FileConfig);
    case 'command':
      return verifyCommand(verification.config as CommandConfig);
    case 'git':
      return verifyGit(verification.config as GitConfig);
    case 'env':
      return verifyEnv(verification.config as EnvConfig);
    case 'composite':
      return verifyComposite(verification.config as CompositeConfig);
    case 'chat':
      return verifyChat(verification.config as ChatConfig);
    default:
      return { success: false, message: `Unknown verification type: ${verification.type}` };
  }
}

// Chat verification - auto-completed through conversation, or manually confirmed
interface ChatConfig {
  topicPattern: string;
  matchAgentResponse?: boolean;
  caseInsensitive?: boolean;
}

async function verifyChat(_config: ChatConfig): Promise<VerificationResult> {
  // Chat verification happens automatically via post-response analysis in websocket.ts.
  // When triggered manually via the verify button, we treat it as a manual confirmation.
  return {
    success: true,
    message: 'Chat verification: auto-completed through conversation, or manually confirmed',
  };
}

// Manual verification - always succeeds (player confirms)
interface ManualConfig {
  confirmationText: string;
}

async function verifyManual(_config: ManualConfig): Promise<VerificationResult> {
  return {
    success: true,
    message: 'Manual verification accepted',
  };
}

// File verification
interface FileConfig {
  path: string;
  condition: 'exists' | 'not-exists' | 'contains' | 'matches';
  pattern?: string;
  caseSensitive?: boolean;
}

async function verifyFile(config: FileConfig): Promise<VerificationResult> {
  const filePath = path.resolve(process.cwd(), '..', config.path);

  try {
    await fs.access(filePath);
    const fileExists = true;

    if (config.condition === 'exists') {
      return fileExists
        ? { success: true, message: `File exists: ${config.path}` }
        : { success: false, message: `File not found: ${config.path}` };
    }

    if (config.condition === 'not-exists') {
      return fileExists
        ? { success: false, message: `File should not exist: ${config.path}` }
        : { success: true, message: `File correctly absent: ${config.path}` };
    }

    if (config.condition === 'contains' && config.pattern) {
      const content = await fs.readFile(filePath, 'utf-8');
      const flags = config.caseSensitive ? '' : 'i';
      const regex = new RegExp(config.pattern, flags);
      
      return regex.test(content)
        ? { success: true, message: `File contains expected pattern` }
        : { success: false, message: `File does not contain expected pattern` };
    }

    if (config.condition === 'matches' && config.pattern) {
      const content = await fs.readFile(filePath, 'utf-8');
      const flags = config.caseSensitive ? '' : 'i';
      const regex = new RegExp(config.pattern, flags);
      
      return regex.test(content)
        ? { success: true, message: `File matches expected pattern` }
        : { success: false, message: `File does not match expected pattern` };
    }

    return { success: false, message: 'Invalid file verification configuration' };
  } catch (error) {
    if (config.condition === 'not-exists') {
      return { success: true, message: `File correctly absent: ${config.path}` };
    }
    return { success: false, message: `File not found: ${config.path}` };
  }
}

// Command verification
interface CommandConfig {
  command: string;
  cwd?: string;
  expectedOutput?: string;
  expectedExitCode?: number;
  timeout?: number;
}

async function verifyCommand(config: CommandConfig): Promise<VerificationResult> {
  const cwd = config.cwd ? path.resolve(process.cwd(), '..', config.cwd) : path.resolve(process.cwd(), '..');
  const timeout = config.timeout || 30000;

  try {
    const { stdout, stderr } = await execAsync(config.command, { 
      cwd,
      timeout,
    });

    // Check expected output if specified
    if (config.expectedOutput) {
      const outputMatch = stdout.includes(config.expectedOutput) || stderr.includes(config.expectedOutput);
      return outputMatch
        ? { success: true, message: 'Command output matches expected', details: stdout }
        : { success: false, message: 'Command output does not match expected', details: stdout };
    }

    return { success: true, message: 'Command executed successfully', details: stdout };
  } catch (error: any) {
    // Check if it was an expected exit code
    if (config.expectedExitCode !== undefined && error.code === config.expectedExitCode) {
      return { success: true, message: `Command exited with expected code ${config.expectedExitCode}` };
    }
    
    return { 
      success: false, 
      message: 'Command failed', 
      error: error.message,
      details: error.stderr || error.stdout,
    };
  }
}

// Git verification
interface GitConfig {
  type: 'branch-exists' | 'branch-current' | 'has-commits' | 'file-staged' | 'clean-working-tree' | 'remote-exists';
  name?: string;
  pattern?: string;
  count?: number;
}

async function verifyGit(config: GitConfig): Promise<VerificationResult> {
  const git: SimpleGit = simpleGit(path.resolve(process.cwd(), '..'));

  try {
    switch (config.type) {
      case 'branch-exists': {
        const branches = await git.branchLocal();
        const exists = config.pattern 
          ? branches.all.some(b => new RegExp(config.pattern!).test(b))
          : branches.all.includes(config.name || '');
        return exists
          ? { success: true, message: `Branch exists: ${config.name || config.pattern}` }
          : { success: false, message: `Branch not found: ${config.name || config.pattern}` };
      }

      case 'branch-current': {
        const branches = await git.branchLocal();
        const isCurrent = config.pattern
          ? new RegExp(config.pattern).test(branches.current)
          : branches.current === config.name;
        return isCurrent
          ? { success: true, message: `Current branch is: ${branches.current}` }
          : { success: false, message: `Expected branch ${config.name}, but current is ${branches.current}` };
      }

      case 'has-commits': {
        const log = await git.log();
        const hasEnough = log.total >= (config.count || 1);
        return hasEnough
          ? { success: true, message: `Repository has ${log.total} commits` }
          : { success: false, message: `Expected at least ${config.count} commits, found ${log.total}` };
      }

      case 'file-staged': {
        const status = await git.status();
        const isStaged = config.pattern
          ? status.staged.some(f => new RegExp(config.pattern!).test(f))
          : status.staged.includes(config.name || '');
        return isStaged
          ? { success: true, message: `File is staged: ${config.name || config.pattern}` }
          : { success: false, message: `File is not staged: ${config.name || config.pattern}` };
      }

      case 'clean-working-tree': {
        const status = await git.status();
        const isClean = status.isClean();
        return isClean
          ? { success: true, message: 'Working tree is clean' }
          : { success: false, message: 'Working tree has uncommitted changes' };
      }

      case 'remote-exists': {
        const remotes = await git.getRemotes();
        const exists = remotes.some(r => r.name === config.name);
        return exists
          ? { success: true, message: `Remote exists: ${config.name}` }
          : { success: false, message: `Remote not found: ${config.name}` };
      }

      default:
        return { success: false, message: `Unknown git verification type: ${config.type}` };
    }
  } catch (error) {
    return { 
      success: false, 
      message: 'Git verification failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// Environment verification
interface EnvConfig {
  type: 'node-version' | 'npm-version' | 'command-exists' | 'env-var' | 'custom';
  minVersion?: string;
  command?: string;
  varName?: string;
  expectedValue?: string;
}

async function verifyEnv(config: EnvConfig): Promise<VerificationResult> {
  try {
    switch (config.type) {
      case 'node-version': {
        const { stdout } = await execAsync('node --version');
        const version = stdout.trim().replace('v', '');
        if (config.minVersion) {
          const isValid = compareVersions(version, config.minVersion) >= 0;
          return isValid
            ? { success: true, message: `Node.js version ${version} meets minimum ${config.minVersion}` }
            : { success: false, message: `Node.js version ${version} is below minimum ${config.minVersion}` };
        }
        return { success: true, message: `Node.js version: ${version}` };
      }

      case 'npm-version': {
        const { stdout } = await execAsync('npm --version');
        const version = stdout.trim();
        if (config.minVersion) {
          const isValid = compareVersions(version, config.minVersion) >= 0;
          return isValid
            ? { success: true, message: `npm version ${version} meets minimum ${config.minVersion}` }
            : { success: false, message: `npm version ${version} is below minimum ${config.minVersion}` };
        }
        return { success: true, message: `npm version: ${version}` };
      }

      case 'command-exists': {
        if (!config.command) {
          return { success: false, message: 'No command specified' };
        }
        try {
          await execAsync(`which ${config.command}`);
          return { success: true, message: `Command exists: ${config.command}` };
        } catch {
          try {
            await execAsync(`where ${config.command}`); // Windows
            return { success: true, message: `Command exists: ${config.command}` };
          } catch {
            return { success: false, message: `Command not found: ${config.command}` };
          }
        }
      }

      case 'env-var': {
        if (!config.varName) {
          return { success: false, message: 'No environment variable name specified' };
        }
        const value = process.env[config.varName];
        if (value === undefined) {
          return { success: false, message: `Environment variable not set: ${config.varName}` };
        }
        if (config.expectedValue && value !== config.expectedValue) {
          return { success: false, message: `Environment variable ${config.varName} has unexpected value` };
        }
        return { success: true, message: `Environment variable ${config.varName} is set` };
      }

      case 'custom': {
        if (!config.command) {
          return { success: false, message: 'No custom command specified' };
        }
        const { stdout } = await execAsync(config.command);
        return { success: true, message: 'Custom check passed', details: stdout };
      }

      default:
        return { success: false, message: `Unknown env verification type: ${config.type}` };
    }
  } catch (error) {
    return {
      success: false,
      message: 'Environment verification failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// Composite verification
interface CompositeConfig {
  operator: 'and' | 'or';
  checks: Array<{
    type: string;
    config: unknown;
  }>;
}

async function verifyComposite(config: CompositeConfig): Promise<VerificationResult> {
  const results: VerificationResult[] = [];

  for (const check of config.checks) {
    const result = await runVerification(check as VerificationRequest['verification']);
    results.push(result);

    // Short-circuit for OR on success
    if (config.operator === 'or' && result.success) {
      return { 
        success: true, 
        message: 'One or more conditions met',
        details: results.map(r => r.message).join('\n'),
      };
    }

    // Short-circuit for AND on failure
    if (config.operator === 'and' && !result.success) {
      return { 
        success: false, 
        message: 'Not all conditions met',
        details: results.map(r => r.message).join('\n'),
      };
    }
  }

  // Final result
  if (config.operator === 'and') {
    return { 
      success: true, 
      message: 'All conditions met',
      details: results.map(r => r.message).join('\n'),
    };
  } else {
    return { 
      success: false, 
      message: 'No conditions met',
      details: results.map(r => r.message).join('\n'),
    };
  }
}

// Helper: Compare semantic versions
function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(Number);
  const partsB = b.split('.').map(Number);
  
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const partA = partsA[i] || 0;
    const partB = partsB[i] || 0;
    if (partA > partB) return 1;
    if (partA < partB) return -1;
  }
  
  return 0;
}
