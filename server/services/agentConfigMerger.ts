import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseAgentsFile, AgentDefinition } from './agentsParser.js';
import { getConfigPaths } from '../utils/configPath.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Root agent configuration structure
 * Maps agent IDs to their role definitions and permissions
 */
export interface RootAgentConfig {
  agents: Record<string, {
    role: string;
    permissions: {
      canEditCode: boolean;
      canRunCommands: boolean;
    };
    rpiPhase: 'research' | 'plan' | 'implement' | 'all';
  }>;
  unlockOrder: string[];
}

/**
 * Merged agent definition combining root config with repo-specific overrides
 */
export interface MergedAgentDefinition extends AgentDefinition {
  role: string;
  permissions: {
    canEditCode: boolean;
    canRunCommands: boolean;
  };
  rpiPhase: 'research' | 'plan' | 'implement' | 'all';
}

/**
 * Get the path to the root config directory
 * This is located in the Storm the Keep repository itself
 */
function getRootConfigPath(): string {
  // The root config is in .stk-root-config at the repository root
  // Go up from server/services to the repository root
  const repoRoot = path.resolve(__dirname, '../../');
  return path.join(repoRoot, '.stk-root-config');
}

/**
 * Load the root agent configuration
 * This provides the base configuration that all agents inherit
 */
export async function loadRootAgentConfig(): Promise<RootAgentConfig> {
  const rootConfigPath = getRootConfigPath();
  const configFilePath = path.join(rootConfigPath, 'agents-config.json');
  
  try {
    const content = await fs.readFile(configFilePath, 'utf-8');
    const config = JSON.parse(content) as RootAgentConfig;
    console.log(`📜 Loaded root agent config from: ${configFilePath}`);
    return config;
  } catch (error) {
    console.error('Failed to load root agent config:', error);
    throw new Error('Root agent configuration is required but could not be loaded');
  }
}

/**
 * Load root agent definitions from AGENTS.md
 * These contain the base instructions and safety guidelines
 */
export async function loadRootAgentDefinitions(): Promise<Map<string, AgentDefinition>> {
  const rootConfigPath = getRootConfigPath();
  const agentsFilePath = path.join(rootConfigPath, 'AGENTS.md');
  
  console.log(`📜 Loading root AGENTS.md from: ${agentsFilePath}`);
  return await parseAgentsFile(agentsFilePath);
}

/**
 * Load repo-specific agent definitions
 * These extend and customize the root definitions
 */
export async function loadRepoAgentDefinitions(): Promise<Map<string, AgentDefinition>> {
  const { parentPath, examplePath } = getConfigPaths();
  
  // Try parent repo first
  const parentAgentsPath = path.join(parentPath, 'AGENTS.md');
  try {
    await fs.access(parentAgentsPath);
    console.log(`📜 Loading repo AGENTS.md from: ${parentAgentsPath}`);
    return await parseAgentsFile(parentAgentsPath);
  } catch {
    // Fall back to example config
    const exampleAgentsPath = path.join(examplePath, 'AGENTS.md');
    console.log(`📜 Falling back to example AGENTS.md: ${exampleAgentsPath}`);
    return await parseAgentsFile(exampleAgentsPath);
  }
}

/**
 * Merge agent definitions from root and repo configs
 * Root config provides base instructions and permissions
 * Repo config provides customizations like names and personality
 */
function mergeAgentDefinitions(
  rootConfig: RootAgentConfig,
  rootDefinitions: Map<string, AgentDefinition>,
  repoDefinitions: Map<string, AgentDefinition>
): Map<string, MergedAgentDefinition> {
  const merged = new Map<string, MergedAgentDefinition>();
  
  // Iterate through all agents defined in the root config
  for (const [agentId, agentConfig] of Object.entries(rootConfig.agents)) {
    // Find the root definition by matching the role name (case-insensitive)
    let roleDefinition: AgentDefinition | undefined;
    for (const [, def] of rootDefinitions.entries()) {
      if (def.name.toLowerCase() === agentConfig.role.toLowerCase()) {
        roleDefinition = def;
        break;
      }
    }
    
    if (!roleDefinition) {
      console.warn(`⚠️  No root definition found for role: ${agentConfig.role}`);
      continue;
    }
    
    // Get repo-specific customizations (if any)
    const repoDefinition = repoDefinitions.get(agentId);
    
    // Build the merged prompt
    let mergedPrompt = roleDefinition.prompt;
    
    // If repo has a custom prompt, append it to the root prompt
    if (repoDefinition?.prompt) {
      mergedPrompt = `${roleDefinition.prompt}\n\n---\n\n## Repository-Specific Context\n\n${repoDefinition.prompt}`;
    }
    
    // Create merged definition
    merged.set(agentId, {
      // Use repo name if available, otherwise use role name
      name: repoDefinition?.name || roleDefinition.name,
      // Use repo description if available, otherwise use role description
      description: repoDefinition?.description || roleDefinition.description,
      // Merged prompt (root + repo)
      prompt: mergedPrompt,
      // Tools from either source (repo takes precedence)
      tools: repoDefinition?.tools || roleDefinition.tools || [],
      // Core config from root (cannot be overridden)
      role: agentConfig.role,
      permissions: agentConfig.permissions,
      rpiPhase: agentConfig.rpiPhase,
    });
    
    console.log(`✅ Merged agent definition: ${agentId} (${agentConfig.role})`);
  }
  
  return merged;
}

/**
 * Load and merge all agent configurations
 * This is the main entry point for getting the complete agent configuration
 */
export async function loadMergedAgentConfig(): Promise<{
  definitions: Map<string, MergedAgentDefinition>;
  unlockOrder: string[];
}> {
  console.log('\n📜 Loading two-tier agent configuration...');
  
  // Load root configuration
  const rootConfig = await loadRootAgentConfig();
  const rootDefinitions = await loadRootAgentDefinitions();
  
  // Load repo-specific configuration
  const repoDefinitions = await loadRepoAgentDefinitions();
  
  // Merge the configurations
  const definitions = mergeAgentDefinitions(rootConfig, rootDefinitions, repoDefinitions);
  
  console.log(`✅ Loaded ${definitions.size} merged agent definitions\n`);
  
  return {
    definitions,
    unlockOrder: rootConfig.unlockOrder,
  };
}

/**
 * Convert Map to plain object for JSON serialization
 */
export function mergedDefinitionsToObject(
  definitions: Map<string, MergedAgentDefinition>
): Record<string, MergedAgentDefinition> {
  const result: Record<string, MergedAgentDefinition> = {};
  for (const [key, value] of definitions) {
    result[key] = value;
  }
  return result;
}

export default {
  loadRootAgentConfig,
  loadRootAgentDefinitions,
  loadRepoAgentDefinitions,
  loadMergedAgentConfig,
  mergedDefinitionsToObject,
};
