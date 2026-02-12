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
 * Write progress data to the filesystem using atomic write.
 * Writes to a temporary file first, then renames to prevent corruption
 * from concurrent writes or process crashes.
 *
 * On Windows, fs.rename() cannot overwrite existing files, so we delete
 * the destination file first if it exists (EPERM error workaround).
 */
export declare function writeProgress(data: object): Promise<void>;
declare const _default: {
    getProgressDir: typeof getProgressDir;
    getProgressFilePath: typeof getProgressFilePath;
    ensureProgressDir: typeof ensureProgressDir;
    readProgress: typeof readProgress;
    writeProgress: typeof writeProgress;
};
export default _default;
