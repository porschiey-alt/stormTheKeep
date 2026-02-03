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
/**
 * Parse AGENTS.md file and return agent definitions
 */
export declare function parseAgentsFile(filePath: string): Promise<Map<string, AgentDefinition>>;
/**
 * Get the path to AGENTS.md file
 * Tries parent repo config first, falls back to example config
 */
export declare function getAgentsFilePath(basePath: string): {
    parentPath: string;
    examplePath: string;
};
/**
 * Load agent definitions from AGENTS.md
 * Returns a map of agentId -> AgentDefinition
 */
export declare function loadAgentDefinitions(basePath: string): Promise<Map<string, AgentDefinition>>;
/**
 * Convert Map to plain object for JSON serialization
 */
export declare function agentDefinitionsToObject(definitions: Map<string, AgentDefinition>): Record<string, AgentDefinition>;
declare const _default: {
    parseAgentsFile: typeof parseAgentsFile;
    loadAgentDefinitions: typeof loadAgentDefinitions;
    getAgentsFilePath: typeof getAgentsFilePath;
    agentDefinitionsToObject: typeof agentDefinitionsToObject;
};
export default _default;
