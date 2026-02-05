/**
 * Agent Registry - Dynamic agent management
 * 
 * This module provides runtime access to the agent configuration
 * loaded from the two-tier system (root + repo configs).
 * It replaces hardcoded agent IDs and enums with dynamic lookups.
 */

import type { RootAgentConfig } from './agentConfigMerger.js';

/**
 * Global agent registry
 * Populated during server initialization
 */
let agentConfig: RootAgentConfig | null = null;

/**
 * Initialize the agent registry with configuration
 * Must be called during server startup before handling requests
 */
export function initializeAgentRegistry(config: RootAgentConfig): void {
  agentConfig = config;
  console.log(`📋 Agent registry initialized with ${Object.keys(config.agents).length} agents`);
}

/**
 * Get all agent IDs from configuration
 * Returns the unlock order as the canonical list of agent IDs
 */
export function getAgentIds(): string[] {
  if (!agentConfig) {
    console.warn('⚠️  Agent registry not initialized, returning empty array');
    return [];
  }
  return agentConfig.unlockOrder;
}

/**
 * Check if an agent ID is valid
 */
export function isValidAgentId(agentId: string): boolean {
  return getAgentIds().includes(agentId);
}

/**
 * Get agent configuration by ID
 */
export function getAgentConfig(agentId: string): RootAgentConfig['agents'][string] | null {
  if (!agentConfig) {
    console.warn('⚠️  Agent registry not initialized');
    return null;
  }
  return agentConfig.agents[agentId] || null;
}

/**
 * Check if the registry has been initialized
 */
export function isRegistryInitialized(): boolean {
  return agentConfig !== null;
}

export default {
  initializeAgentRegistry,
  getAgentIds,
  isValidAgentId,
  getAgentConfig,
  isRegistryInitialized,
};
