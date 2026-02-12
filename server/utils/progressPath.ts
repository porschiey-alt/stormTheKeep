import path from 'path';
import fs from 'fs/promises';
import { getConfigPaths } from './configPath.js';

const PROGRESS_DIR = 'progress';
const PROGRESS_FILE = 'player-progress.json';

/**
 * Get the path to the progress directory.
 * Progress files are always written to .stk-config/progress/ (creating it if needed).
 * This is different from config files which fall back to example-config for reading.
 */
export function getProgressDir(): string {
  // Always use parentPath (.stk-config) for writing progress data
  // Don't fall back to example-config like we do for reading config files
  const { parentPath } = getConfigPaths();
  return path.join(parentPath, PROGRESS_DIR);
}

/**
 * Get the path to the progress file.
 */
export function getProgressFilePath(): string {
  const progressDir = getProgressDir();
  return path.join(progressDir, PROGRESS_FILE);
}

/**
 * Ensure the progress directory exists.
 */
export async function ensureProgressDir(): Promise<void> {
  const progressDir = getProgressDir();
  await fs.mkdir(progressDir, { recursive: true });
}

/**
 * Read progress data from the filesystem.
 * Returns null if the file doesn't exist.
 */
export async function readProgress(): Promise<object | null> {
  try {
    const progressPath = getProgressFilePath();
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
 * Write mutex state for serializing concurrent writes.
 *
 * When Zustand persist fires multiple setItem() calls in rapid succession
 * (e.g., quest completion triggers XP update + completed list + current quest),
 * this mutex ensures only one filesystem write executes at a time.
 * If a new write arrives while one is in progress, it replaces any previously
 * queued data so only the latest state is written when the current write finishes.
 */
let writeInProgress = false;
let pendingWrite: object | null = null;

/**
 * Write progress data to the filesystem using atomic write with serialization.
 *
 * Uses a write mutex to prevent concurrent filesystem operations that cause
 * EPERM errors on Windows. When multiple writes arrive simultaneously:
 * - The first write executes immediately
 * - Subsequent writes are coalesced — only the latest data is queued
 * - When the active write completes, it drains the queue with the latest data
 *
 * Each write is atomic: data is written to a unique temp file, then renamed
 * over the destination. On modern Node.js/Windows, fs.rename() uses
 * MoveFileEx(MOVEFILE_REPLACE_EXISTING) which atomically overwrites.
 */
export async function writeProgress(data: object): Promise<void> {
  if (writeInProgress) {
    // A write is already running — queue this data (replacing any prior queued data)
    // so only the latest state gets written when the current write finishes.
    pendingWrite = data;
    return;
  }

  writeInProgress = true;
  try {
    await doWriteProgress(data);

    // Drain: if new data arrived while we were writing, write it now.
    // Loop because another write could arrive during the drain write.
    while (pendingWrite !== null) {
      const nextData = pendingWrite;
      pendingWrite = null;
      await doWriteProgress(nextData);
    }
  } finally {
    writeInProgress = false;
  }
}

/**
 * Internal: perform the actual atomic write to disk.
 * Writes to a uniquely-named temp file, then renames over the destination.
 */
async function doWriteProgress(data: object): Promise<void> {
  await ensureProgressDir();
  const progressPath = getProgressFilePath();
  // Use a unique temp filename to avoid collisions if cleanup is needed
  const tempPath = `${progressPath}.${Date.now()}.tmp`;

  try {
    // Write to temp file first
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');

    // Atomically rename temp file over the destination.
    // On modern Node.js (v14.14+) on Windows, fs.rename() uses
    // MoveFileEx with MOVEFILE_REPLACE_EXISTING, so no unlink is needed.
    await fs.rename(tempPath, progressPath);
  } catch (error) {
    // Clean up the temp file on failure so it doesn't litter the directory
    try {
      await fs.unlink(tempPath);
    } catch {
      // Ignore cleanup errors — the temp file may not have been created
    }
    throw error;
  }
}

/**
 * Reset write mutex state. Exported only for testing.
 */
export function _resetWriteState(): void {
  writeInProgress = false;
  pendingWrite = null;
}

export default {
  getProgressDir,
  getProgressFilePath,
  ensureProgressDir,
  readProgress,
  writeProgress,
  _resetWriteState,
};
