import type { AgentId } from './agent';

// Quest definition types
export interface Quest {
  id: string;
  title: string;
  description: string;
  agent: AgentId;
  order: number;
  objectives: QuestObjective[];
  hints?: string[];
  resources?: ResourceLink[];
  verification: VerificationConfig;
  completionMessage: string;
  xpReward: number;
  storyText?: string;
}

export interface QuestObjective {
  id: string;
  description: string;
  verification: VerificationConfig;
  optional?: boolean;
}

export interface ResourceLink {
  title: string;
  url: string;
  type: 'docs' | 'video' | 'code' | 'external';
}

// Verification configuration types
export type VerificationType = 'manual' | 'file' | 'command' | 'git' | 'env' | 'composite' | 'chat';

export interface VerificationConfig {
  type: VerificationType;
  config: VerificationConfigUnion;
}

export type VerificationConfigUnion =
  | ManualVerifyConfig
  | FileVerifyConfig
  | CommandVerifyConfig
  | GitVerifyConfig
  | EnvVerifyConfig
  | CompositeVerifyConfig
  | ChatVerifyConfig;

export interface ManualVerifyConfig {
  confirmationText: string;
}

export interface FileVerifyConfig {
  path: string;
  condition: 'exists' | 'not-exists' | 'contains' | 'matches';
  pattern?: string;
  caseSensitive?: boolean;
}

export interface CommandVerifyConfig {
  command: string;
  cwd?: string;
  expectedOutput?: string;
  expectedExitCode?: number;
  timeout?: number;
}

export interface GitVerifyConfig {
  type: 'branch-exists' | 'branch-current' | 'has-commits' | 'file-staged' | 'clean-working-tree' | 'remote-exists';
  name?: string;
  pattern?: string;
  count?: number;
}

export interface EnvVerifyConfig {
  type: 'node-version' | 'npm-version' | 'command-exists' | 'env-var' | 'custom';
  minVersion?: string;
  command?: string;
  varName?: string;
  expectedValue?: string;
}

export interface CompositeVerifyConfig {
  operator: 'and' | 'or';
  checks: VerificationConfig[];
}

export interface ChatVerifyConfig {
  /** Regex pattern to match against the user's message */
  topicPattern: string;
  /** If true, also match against the agent's response (default: false) */
  matchAgentResponse?: boolean;
  /** Case-insensitive matching (default: true) */
  caseInsensitive?: boolean;
}

// Verification result types
export interface VerificationResult {
  success: boolean;
  message: string;
  details?: string;
  error?: string;
}

// Quest state types
export interface QuestProgress {
  questId: string;
  startedAt: Date;
  completedAt?: Date;
  objectiveProgress: Record<string, boolean>;
  attempts: number;
}

export interface QuestState {
  available: string[];
  completed: string[];
  current: string | null;
  progress: Record<string, QuestProgress>;
}

// Quest context for injecting into agent prompts
export interface QuestContext {
  questId: string;
  title: string;
  description: string;
  objectives: Array<{
    id: string;
    description: string;
    completed: boolean;
  }>;
  hints?: string[];
}
