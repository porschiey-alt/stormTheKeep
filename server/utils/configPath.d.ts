/**
 * Get paths to configuration directories.
 * Priority:
 *   1. Parent repo's .stk-config/ (when used as submodule)
 *   2. Local example-config/ (for development)
 */
export declare function getConfigPaths(): {
    parentPath: string;
    examplePath: string;
};
/**
 * Resolve a config file path, checking parent repo first then falling back to example.
 * @param relativePath - Path relative to the config directory (e.g., 'config.json', 'quests/')
 * @returns The resolved absolute path
 */
export declare function resolveConfigPath(relativePath: string): Promise<string>;
/**
 * Get the root of the user's repository (parent of the submodule).
 * Used for file verification and other operations that target the user's repo.
 */
export declare function getUserRepoRoot(): string;
/**
 * Get the root of this stormthekeep installation.
 */
export declare function getAppRoot(): string;
declare const _default: {
    getConfigPaths: typeof getConfigPaths;
    resolveConfigPath: typeof resolveConfigPath;
    getUserRepoRoot: typeof getUserRepoRoot;
    getAppRoot: typeof getAppRoot;
    CONFIG_DIR_NAME: string;
};
export default _default;
