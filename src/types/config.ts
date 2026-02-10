import type { AgentId, AgentOverride } from './agent';
import type { ThemeConfigSettings } from './theme';

// Main configuration for downstream repos
export interface StormTheKeepConfig {
  repo: RepoConfig;
  agents?: Partial<Record<AgentId, AgentOverride>>;
  progression: ProgressionConfig;
  aiIntegration?: AIIntegrationConfig;
  theme?: ThemeConfigSettings;
}

export interface RepoConfig {
  name: string;
  description: string;
  welcomeMessage: string;
  techStack: string[];
  repoUrl?: string;
}

export interface ProgressionConfig {
  questsPerAgent: number;
  allowSkip: boolean;
  showLockedQuests: boolean;
}

export interface AIIntegrationConfig {
  provider: 'roocode' | 'openai' | 'custom' | 'none';
  endpoint?: string;
  apiKey?: string;
}


// Default configuration
export const DEFAULT_CONFIG: StormTheKeepConfig = {
  repo: {
    name: 'Unknown Repository',
    description: 'A mysterious codebase awaits your exploration...',
    welcomeMessage: 'Welcome, brave developer! Your journey begins here.',
    techStack: [],
  },
  progression: {
    questsPerAgent: 5,
    allowSkip: false,
    showLockedQuests: true,
  },
  aiIntegration: {
    provider: 'none',
  },
};
