import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration directory name used in parent repo
const CONFIG_DIR_NAME = '.stk-config';

/**
 * Get paths to configuration directories.
 * Priority:
 *   1. Parent repo's .stk-config/ (when used as submodule)
 *   2. Local example-config/ (for development)
 */
export function getConfigPaths() {
  // When used as submodule: <user-repo>/stormthekeep/server/utils/ -> <user-repo>/.stk-config/
  const parentPath = path.resolve(__dirname, '../../../..', CONFIG_DIR_NAME);
  // Fallback for development: server/utils/ -> example-config/
  const examplePath = path.resolve(__dirname, '../../example-config');
  
  return { parentPath, examplePath };
}

/**
 * Resolve a config file path, checking parent repo first then falling back to example.
 * @param relativePath - Path relative to the config directory (e.g., 'config.json', 'quests/')
 * @returns The resolved absolute path
 */
export async function resolveConfigPath(relativePath: string): Promise<string> {
  const { parentPath, examplePath } = getConfigPaths();
  
  const parentFilePath = path.join(parentPath, relativePath);
  
  try {
    await fs.access(parentFilePath);
    return parentFilePath;
  } catch {
    // Fall back to example config
    return path.join(examplePath, relativePath);
  }
}

/**
 * Get the root of the user's repository (parent of the submodule).
 * Used for file verification and other operations that target the user's repo.
 */
export function getUserRepoRoot(): string {
  // server/utils/ -> ../../.. (stormthekeep root) -> .. (user repo root)
  return path.resolve(__dirname, '../../../..');
}

/**
 * Get the root of this stormthekeep installation.
 */
export function getAppRoot(): string {
  // server/utils/ -> ../..
  return path.resolve(__dirname, '../..');
}

export default {
  getConfigPaths,
  resolveConfigPath,
  getUserRepoRoot,
  getAppRoot,
  CONFIG_DIR_NAME,
};
