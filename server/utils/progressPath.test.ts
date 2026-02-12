import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import path from 'path';
import * as fs from 'fs/promises';
import { 
  getProgressDir, 
  getProgressFilePath, 
  ensureProgressDir, 
  readProgress, 
  writeProgress,
  _resetWriteState,
} from './progressPath.js';

// Mock dependencies
vi.mock('fs/promises');
vi.mock('./configPath.js', () => ({
  getConfigPaths: vi.fn(() => ({
    parentPath: path.join('/mock', 'repo', '.stk-config'),
    examplePath: path.join('/mock', 'repo', 'stormthekeep', 'example-config'),
  })),
}));

describe('progressPath', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetWriteState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getProgressDir', () => {
    it('should return progress directory in .stk-config', () => {
      const result = getProgressDir();
      expect(result).toBe(path.join('/mock', 'repo', '.stk-config', 'progress'));
    });

    it('should be synchronous and not check filesystem', () => {
      // Should not call any fs functions
      getProgressDir();
      expect(fs.access).not.toHaveBeenCalled();
    });
  });

  describe('getProgressFilePath', () => {
    it('should return progress file path in .stk-config', () => {
      const result = getProgressFilePath();
      expect(result).toBe(path.join('/mock', 'repo', '.stk-config', 'progress', 'player-progress.json'));
    });
  });

  describe('ensureProgressDir', () => {
    it('should create progress directory with recursive option', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);

      await ensureProgressDir();

      expect(fs.mkdir).toHaveBeenCalledWith(
        path.join('/mock', 'repo', '.stk-config', 'progress'),
        { recursive: true }
      );
    });

    it('should create parent directories if they do not exist', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);

      await ensureProgressDir();

      // The recursive: true option should handle creating parent dirs
      expect(fs.mkdir).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ recursive: true })
      );
    });
  });

  describe('readProgress', () => {
    it('should return null when file does not exist', async () => {
      const error = new Error('ENOENT') as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      vi.mocked(fs.readFile).mockRejectedValue(error);

      const result = await readProgress();

      expect(result).toBeNull();
    });

    it('should return parsed JSON when file exists', async () => {
      const mockData = { quests: { current: 'test-quest' } };
      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(mockData));

      const result = await readProgress();

      expect(result).toEqual(mockData);
    });

    it('should return null when JSON is corrupted', async () => {
      vi.mocked(fs.readFile).mockResolvedValue('{ invalid json');

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const result = await readProgress();

      expect(result).toBeNull();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Progress file is corrupted, treating as empty:',
        expect.any(String)
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe('writeProgress', () => {
    it('should ensure directory exists before writing', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      vi.mocked(fs.rename).mockResolvedValue();

      const data = { quests: { current: 'test-quest' } };
      await writeProgress(data);

      expect(fs.mkdir).toHaveBeenCalledWith(
        path.join('/mock', 'repo', '.stk-config', 'progress'),
        { recursive: true }
      );
    });

    it('should write to temp file then atomically rename', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      vi.mocked(fs.rename).mockResolvedValue();

      const data = { quests: { current: 'test-quest' } };
      await writeProgress(data);

      const expectedPath = path.join('/mock', 'repo', '.stk-config', 'progress', 'player-progress.json');

      // Should write to a temp file (with timestamp suffix)
      expect(fs.writeFile).toHaveBeenCalledWith(
        expect.stringMatching(/player-progress\.json\.\d+\.tmp$/),
        JSON.stringify(data, null, 2),
        'utf-8'
      );
      // Should rename temp file to the final destination
      expect(fs.rename).toHaveBeenCalledWith(
        expect.stringMatching(/player-progress\.json\.\d+\.tmp$/),
        expectedPath
      );
    });

    it('should not call unlink during normal write (atomic rename only)', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      vi.mocked(fs.rename).mockResolvedValue();

      const data = { quests: { current: 'test-quest' } };
      await writeProgress(data);

      // unlink should NOT be called during normal operation —
      // modern Node.js rename() overwrites atomically on Windows
      expect(fs.unlink).not.toHaveBeenCalled();
    });

    it('should use consistent paths throughout write operation', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      vi.mocked(fs.rename).mockResolvedValue();

      const data = { quests: { current: 'test-quest' } };
      await writeProgress(data);

      // Get all the paths used in the calls
      const mkdirPath = vi.mocked(fs.mkdir).mock.calls[0][0];
      const writeFilePath = vi.mocked(fs.writeFile).mock.calls[0][0];
      const renamePaths = vi.mocked(fs.rename).mock.calls[0];

      // All paths should be within the same directory
      expect(path.dirname(writeFilePath as string)).toBe(mkdirPath);
      expect(path.dirname(renamePaths[0] as string)).toBe(mkdirPath);
      expect(path.dirname(renamePaths[1] as string)).toBe(mkdirPath);
    });

    it('should create directory on first write', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      vi.mocked(fs.rename).mockResolvedValue();

      const data = { quests: { current: 'first-quest' } };
      await writeProgress(data);

      // Should call mkdir with recursive: true to create all parent directories
      expect(fs.mkdir).toHaveBeenCalledWith(
        expect.stringContaining('.stk-config'),
        expect.objectContaining({ recursive: true })
      );
    });

    it('should clean up temp file when rename fails', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      const renameError = new Error('EACCES') as NodeJS.ErrnoException;
      renameError.code = 'EACCES';
      vi.mocked(fs.rename).mockRejectedValue(renameError);
      vi.mocked(fs.unlink).mockResolvedValue();

      const data = { quests: { current: 'test-quest' } };

      await expect(writeProgress(data)).rejects.toThrow('EACCES');

      // Should attempt to clean up the temp file
      expect(fs.unlink).toHaveBeenCalledWith(
        expect.stringMatching(/player-progress\.json\.\d+\.tmp$/)
      );
    });

    it('should propagate errors even if temp file cleanup fails', async () => {
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      const renameError = new Error('EACCES') as NodeJS.ErrnoException;
      renameError.code = 'EACCES';
      vi.mocked(fs.rename).mockRejectedValue(renameError);
      // Cleanup also fails
      vi.mocked(fs.unlink).mockRejectedValue(new Error('cleanup failed'));

      const data = { quests: { current: 'test-quest' } };

      // Original error should propagate, not the cleanup error
      await expect(writeProgress(data)).rejects.toThrow('EACCES');
    });

    describe('write mutex / coalescing', () => {
      it('should serialize concurrent writes', async () => {
        const writeOrder: string[] = [];

        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockImplementation(async (_path, data) => {
          writeOrder.push(`write:${JSON.parse(data as string).seq}`);
        });
        vi.mocked(fs.rename).mockImplementation(async () => {
          writeOrder.push('rename');
        });

        // Fire two writes concurrently
        const p1 = writeProgress({ seq: 1 });
        const p2 = writeProgress({ seq: 2 });

        await Promise.all([p1, p2]);

        // The first write executes immediately.
        // The second write is coalesced and drains after the first completes.
        // So we should see: write:1, rename, write:2, rename
        expect(writeOrder).toEqual(['write:1', 'rename', 'write:2', 'rename']);
      });

      it('should coalesce multiple queued writes to only the latest', async () => {
        let writeResolve: (() => void) | null = null;

        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        // First writeFile call blocks until we resolve it manually
        vi.mocked(fs.writeFile).mockImplementation(async () => {
          if (writeResolve === null) {
            await new Promise<void>((resolve) => {
              writeResolve = resolve;
            });
          }
        });
        vi.mocked(fs.rename).mockResolvedValue();

        // First write starts and blocks on writeFile
        const p1 = writeProgress({ seq: 1 });

        // Wait a tick to ensure p1 is in-flight
        await new Promise((r) => setTimeout(r, 0));

        // Queue up three more writes while p1 is blocked
        const p2 = writeProgress({ seq: 2 });
        const p3 = writeProgress({ seq: 3 });
        const p4 = writeProgress({ seq: 4 });

        // p2, p3, p4 should return immediately (coalesced)
        // Only the latest (seq: 4) should be in the pending queue

        // Unblock the first write
        writeResolve!();

        await Promise.all([p1, p2, p3, p4]);

        // writeFile should be called exactly 2 times:
        // 1. The first write (seq: 1)
        // 2. The coalesced drain write (seq: 4 — the latest)
        expect(fs.writeFile).toHaveBeenCalledTimes(2);

        // Verify the second write used the latest data (seq: 4)
        const secondWriteData = JSON.parse(
          vi.mocked(fs.writeFile).mock.calls[1][1] as string
        );
        expect(secondWriteData.seq).toBe(4);
      });

      it('should release mutex even when write fails', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockRejectedValueOnce(new Error('disk full'));
        vi.mocked(fs.unlink).mockResolvedValue(); // temp cleanup

        // First write fails
        await expect(writeProgress({ seq: 1 })).rejects.toThrow('disk full');

        // Mutex should be released — next write should execute normally
        vi.mocked(fs.writeFile).mockResolvedValue();
        vi.mocked(fs.rename).mockResolvedValue();

        await writeProgress({ seq: 2 });

        // Second call should have succeeded
        expect(fs.rename).toHaveBeenCalledTimes(1);
      });
    });
  });
});
