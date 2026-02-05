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
  const parentPath = path.resolve(__dirname, '../../..', CONFIG_DIR_NAME);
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
 * Get the root directory where the config was found.
 * This is the parent of the .stk-config directory.
 * For example, if config is at /repo/.stk-config/config.json, returns /repo
 * @returns The resolved absolute path to the repo root, or process.cwd() as fallback
 */
export async function getConfigRoot(): Promise<string> {
  const { parentPath, examplePath } = getConfigPaths();
  
  try {
    await fs.access(path.join(parentPath, 'config.json'));
    // Config found in parentPath (.stk-config), return its parent
    return path.dirname(parentPath);
  } catch {
    try {
      await fs.access(path.join(examplePath, 'config.json'));
      // Config found in examplePath, return its parent
      return path.dirname(examplePath);
    } catch {
      // No config found, fall back to cwd
      return process.cwd();
    }
  }
}

/**
 * Get the root of the user's repository (parent of the submodule).
 * Used for file verification and other operations that target the user's repo.
 * @deprecated Use getConfigRoot() for dynamic config-based resolution
 */
export function getUserRepoRoot(): string {
  // server/utils/ -> ../../.. (user repo root)
  return path.resolve(__dirname, '../../..');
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
  getConfigRoot,
  getUserRepoRoot,
  getAppRoot,
  CONFIG_DIR_NAME,
};
