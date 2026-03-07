import type { StateStorage } from 'zustand/middleware';

/**
 * Maximum number of retry attempts when the server isn't ready yet.
 * With exponential backoff (500ms, 1s, 2s, 4s, 8s), this covers ~15.5s of startup delay.
 */
const MAX_RETRIES = 5;
const INITIAL_RETRY_DELAY_MS = 500;

/**
 * Hydration gate: setItem() is blocked until getItem() has resolved at least once.
 * This prevents Zustand from persisting the initial/default state before the
 * saved state has been loaded from the server.
 * 
 * This MUST be module-level (not inside createServerStorage) because
 * createJSONStorage's factory function creates new storage instances on each call.
 */
let hydrated = false;

/**
 * Fetch with retry logic for server startup race condition.
 * When Vite starts before the Express server, API calls fail with ECONNREFUSED.
 * This retries with exponential backoff until the server is available.
 */
async function fetchWithRetry(url: string, options?: RequestInit): Promise<Response> {
  let lastError: unknown;
  
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, options);
      return response;
    } catch (error) {
      lastError = error;
      
      if (attempt < MAX_RETRIES) {
        const delay = INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt);
        console.warn(`[serverStorage] Server not ready, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
}

/**
 * Custom storage adapter that uses the server API instead of localStorage.
 * This allows progress to be saved to the filesystem rather than browser storage.
 * 
 * Includes two protections against the startup race condition where the Vite dev
 * client starts before the Express server is ready:
 * 
 * 1. **getItem() retries** - Uses exponential backoff to wait for the server.
 * 2. **setItem() hydration gate** - Blocks all writes until getItem() has completed
 *    at least once, preventing the initial/empty state from overwriting saved progress.
 */
export const createServerStorage = (): StateStorage => {
  return {
    getItem: async (_name: string): Promise<string | null> => {
      try {
        const response = await fetchWithRetry('/api/progress');
        
        if (!response.ok) {
          console.error('Failed to load progress from server:', response.statusText);
          return null;
        }
        
        const data = await response.json();
        
        // If data is empty, return null (no saved state yet)
        if (Object.keys(data).length === 0) {
          return null;
        }
        
        // Return the data as a JSON string (Zustand expects string from getItem)
        return JSON.stringify(data);
      } catch (error) {
        console.error('Error loading progress after retries:', error);
        return null;
      } finally {
        // Mark hydration as complete regardless of success/failure.
        // If the server truly never comes up, we still need to unblock setItem()
        // eventually so the app doesn't silently lose all in-session progress.
        hydrated = true;
      }
    },
    
    setItem: async (_name: string, value: string): Promise<void> => {
      // Block writes until hydration is complete to prevent overwriting saved progress
      // with the Zustand initial/default state.
      if (!hydrated) {
        return;
      }
      
      try {
        const data = JSON.parse(value);
        
        const response = await fetch('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
          keepalive: true,
        });
        
        if (!response.ok) {
          console.error('Failed to save progress to server:', response.statusText);
        }
      } catch (error) {
        // Note: Errors are logged but not thrown to avoid breaking Zustand persist middleware.
        // The in-memory state remains consistent even if the server save fails.
        console.error('Error saving progress:', error);
      }
    },
    
    removeItem: async (_name: string): Promise<void> => {
      try {
        // Use DELETE endpoint to explicitly reset progress.
        // This bypasses the POST safeguard that blocks empty-state overwrites,
        // ensuring intentional resets actually persist to disk.
        const response = await fetch('/api/progress', {
          method: 'DELETE',
        });
        
        if (!response.ok) {
          console.error('Failed to clear progress on server:', response.statusText);
        }
      } catch (error) {
        // Note: Errors are logged but not thrown to avoid breaking Zustand persist middleware.
        console.error('Error clearing progress:', error);
      }
    },
  };
};
