import { AgentDefinition } from './agentsParser.js';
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
 * Load the root agent configuration
 * This provides the base configuration that all agents inherit
 */
export declare function loadRootAgentConfig(): Promise<RootAgentConfig>;
/**
 * Load root agent definitions from AGENTS.md
 * These contain the base instructions and safety guidelines
 */
export declare function loadRootAgentDefinitions(): Promise<Map<string, AgentDefinition>>;
/**
 * Load repo-specific agent definitions
 * These extend and customize the root definitions
 */
export declare function loadRepoAgentDefinitions(): Promise<Map<string, AgentDefinition>>;
/**
 * Load and merge all agent configurations
 * This is the main entry point for getting the complete agent configuration
 */
export declare function loadMergedAgentConfig(): Promise<{
    definitions: Map<string, MergedAgentDefinition>;
    unlockOrder: string[];
}>;
/**
 * Convert Map to plain object for JSON serialization
 */
export declare function mergedDefinitionsToObject(definitions: Map<string, MergedAgentDefinition>): Record<string, MergedAgentDefinition>;
declare const _default: {
    loadRootAgentConfig: typeof loadRootAgentConfig;
    loadRootAgentDefinitions: typeof loadRootAgentDefinitions;
    loadRepoAgentDefinitions: typeof loadRepoAgentDefinitions;
    loadMergedAgentConfig: typeof loadMergedAgentConfig;
    mergedDefinitionsToObject: typeof mergedDefinitionsToObject;
};
export default _default;
