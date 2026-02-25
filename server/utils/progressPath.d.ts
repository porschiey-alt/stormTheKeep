/**
 * Get the path to the progress directory.
 * Progress files are always written to .stk-config/progress/ (creating it if needed).
 * This is different from config files which fall back to example-config for reading.
 */
export declare function getProgressDir(): string;
/**
 * Get the path to the progress file.
 */
export declare function getProgressFilePath(): string;
/**
 * Ensure the progress directory exists.
 */
export declare function ensureProgressDir(): Promise<void>;
/**
 * Read progress data from the filesystem.
 * Returns null if the file doesn't exist.
 */
export declare function readProgress(): Promise<object | null>;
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
export declare function writeProgress(data: object): Promise<void>;
/**
 * Reset write mutex state. Exported only for testing.
 */
export declare function _resetWriteState(): void;
declare const _default: {
    getProgressDir: typeof getProgressDir;
    getProgressFilePath: typeof getProgressFilePath;
    ensureProgressDir: typeof ensureProgressDir;
    readProgress: typeof readProgress;
    writeProgress: typeof writeProgress;
    _resetWriteState: typeof _resetWriteState;
};
export default _default;
