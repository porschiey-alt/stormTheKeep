/**
 * Agent Registry - Dynamic agent management
 *
 * This module provides runtime access to the agent configuration
 * loaded from the two-tier system (root + repo configs).
 * It replaces hardcoded agent IDs and enums with dynamic lookups.
 */
import type { RootAgentConfig } from './agentConfigMerger.js';
/**
 * Initialize the agent registry with configuration
 * Must be called during server startup before handling requests
 */
export declare function initializeAgentRegistry(config: RootAgentConfig): void;
/**
 * Get all agent IDs from configuration
 * Returns the unlock order as the canonical list of agent IDs
 */
export declare function getAgentIds(): string[];
/**
 * Check if an agent ID is valid
 */
export declare function isValidAgentId(agentId: string): boolean;
/**
 * Get agent configuration by ID
 */
export declare function getAgentConfig(agentId: string): RootAgentConfig['agents'][string] | null;
/**
 * Check if the registry has been initialized
 */
export declare function isRegistryInitialized(): boolean;
declare const _default: {
    initializeAgentRegistry: typeof initializeAgentRegistry;
    getAgentIds: typeof getAgentIds;
    isValidAgentId: typeof isValidAgentId;
    getAgentConfig: typeof getAgentConfig;
    isRegistryInitialized: typeof isRegistryInitialized;
};
export default _default;
