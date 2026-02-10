import path from 'path';
import fs from 'fs/promises';
import { resolveConfigPath } from './configPath.js';

const PROGRESS_DIR = 'progress';
const PROGRESS_FILE = 'player-progress.json';

/**
 * Get the path to the progress directory.
 * This will be inside the config directory (either .stk-config or example-config).
 */
export async function getProgressDir(): Promise<string> {
  // Resolve the config directory first
  const configPath = await resolveConfigPath('');
  return path.join(configPath, PROGRESS_DIR);
}

/**
 * Get the path to the progress file.
 */
export async function getProgressFilePath(): Promise<string> {
  const progressDir = await getProgressDir();
  return path.join(progressDir, PROGRESS_FILE);
}

/**
 * Ensure the progress directory exists.
 */
export async function ensureProgressDir(): Promise<void> {
  const progressDir = await getProgressDir();
  await fs.mkdir(progressDir, { recursive: true });
}

/**
 * Read progress data from the filesystem.
 * Returns null if the file doesn't exist.
 */
export async function readProgress(): Promise<object | null> {
  try {
    const progressPath = await getProgressFilePath();
    const data = await fs.readFile(progressPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      // File doesn't exist yet
      return null;
    }
    if (error instanceof SyntaxError) {
      // JSON is corrupted (e.g., from a partial/concurrent write)
      console.error('Progress file is corrupted, treating as empty:', error.message);
      return null;
    }
    throw error;
  }
}

/**
 * Write progress data to the filesystem using atomic write.
 * Writes to a temporary file first, then renames to prevent corruption
 * from concurrent writes or process crashes.
 */
export async function writeProgress(data: object): Promise<void> {
  await ensureProgressDir();
  const progressPath = await getProgressFilePath();
  const tempPath = progressPath + '.tmp';
  
  // Write to temp file first
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  
  // Atomically rename temp file to the real file
  await fs.rename(tempPath, progressPath);
}

export default {
  getProgressDir,
  getProgressFilePath,
  ensureProgressDir,
  readProgress,
  writeProgress,
};
