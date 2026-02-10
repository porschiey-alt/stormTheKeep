/**
 * Get the path to the progress directory.
 * This will be inside the config directory (either .stk-config or example-config).
 */
export declare function getProgressDir(): Promise<string>;
/**
 * Get the path to the progress file.
 */
export declare function getProgressFilePath(): Promise<string>;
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
