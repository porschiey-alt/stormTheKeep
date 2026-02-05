import fs from 'fs/promises';
import path from 'path';
import yaml from 'yaml';
import { getConfigPaths } from '../utils/configPath.js';

// Agent definition from AGENTS.md
export interface AgentDefinition {
  name: string;
  description: string;
  prompt: string;
  tools?: AgentTool[];
}

export interface AgentTool {
  name: string;
  type: 'mcp' | 'builtin';
  server?: string;
}

// Map agent names to IDs (supports both repo-specific and root config names)
const AGENT_NAME_TO_ID: Record<string, string> = {
  // Repo-specific names (example-config)
  'lorekeeper': 'lorekeeper',
  'blacksmith': 'blacksmith',
  'bored guy': 'boredguy',
  'boredguy': 'boredguy',
  'protege': 'protege',
  'protégé': 'protege',
  'wizard': 'wizard',
  // Root config role names
  'research agent': 'research-agent',
  'quality agent': 'quality-agent',
  'implementation agent': 'implementation-agent',
  'feature agent': 'feature-agent',
  'architecture agent': 'architecture-agent',
};

/**
 * Normalize agent name to agent ID
 */
function normalizeAgentName(name: string): string | null {
  const normalized = name.toLowerCase().trim();
  return AGENT_NAME_TO_ID[normalized] || null;
}

/**
 * Parse a single agent definition from YAML frontmatter
 */
function parseAgentBlock(content: string): AgentDefinition | null {
  try {
    // Remove leading/trailing dashes if present
    const cleaned = content.trim().replace(/^---\s*/, '').replace(/\s*---$/, '');
    const parsed = yaml.parse(cleaned);
    
    if (!parsed || !parsed.name) {
      return null;
    }

    return {
      name: parsed.name,
      description: parsed.description || '',
      prompt: parsed.prompt || '',
      tools: parsed.tools || [],
    };
  } catch (error) {
    console.error('Failed to parse agent block:', error);
    return null;
  }
}

/**
 * Parse AGENTS.md file and return agent definitions
 */
export async function parseAgentsFile(filePath: string): Promise<Map<string, AgentDefinition>> {
  const agents = new Map<string, AgentDefinition>();
  
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    
    // Split by document separators (---)
    // The AGENTS.md format uses --- to separate agent definitions
    const blocks = content.split(/\n---\s*\n/);
    
    for (const block of blocks) {
      // Skip empty blocks or comment-only blocks
      if (!block.trim() || block.trim().startsWith('#')) {
        // Check if there's YAML content after the comments
        const yamlStart = block.indexOf('name:');
        if (yamlStart === -1) continue;
      }
      
      const agent = parseAgentBlock(block);
      if (agent) {
        const agentId = normalizeAgentName(agent.name);
        if (agentId) {
          agents.set(agentId, agent);
          console.log(`📜 Loaded agent definition: ${agent.name} (${agentId})`);
        }
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      console.log(`📜 AGENTS.md not found at ${filePath}, using defaults`);
    } else {
      console.error('Error parsing AGENTS.md:', error);
    }
  }
  
  return agents;
}

/**
 * Get the path to AGENTS.md file
 * Tries parent repo .stk-config first, falls back to example config
 */
export function getAgentsFilePath(): { parentPath: string; examplePath: string } {
  const { parentPath, examplePath } = getConfigPaths();
  return {
    parentPath: path.join(parentPath, 'AGENTS.md'),
    examplePath: path.join(examplePath, 'AGENTS.md'),
  };
}

/**
 * Load agent definitions from AGENTS.md
 * Returns a map of agentId -> AgentDefinition
 */
export async function loadAgentDefinitions(): Promise<Map<string, AgentDefinition>> {
  const { parentPath, examplePath } = getAgentsFilePath();
  
  // Try parent repo first
  try {
    await fs.access(parentPath);
    console.log(`📜 Loading AGENTS.md from parent repo: ${parentPath}`);
    return await parseAgentsFile(parentPath);
  } catch {
    // Fall back to example config
    console.log(`📜 Falling back to example AGENTS.md: ${examplePath}`);
    return await parseAgentsFile(examplePath);
  }
}

/**
 * Convert Map to plain object for JSON serialization
 */
export function agentDefinitionsToObject(
  definitions: Map<string, AgentDefinition>
): Record<string, AgentDefinition> {
  const result: Record<string, AgentDefinition> = {};
  for (const [key, value] of definitions) {
    result[key] = value;
  }
  return result;
}

export default {
  parseAgentsFile,
  loadAgentDefinitions,
  getAgentsFilePath,
  agentDefinitionsToObject,
};
