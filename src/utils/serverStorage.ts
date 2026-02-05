import type { StateStorage } from 'zustand/middleware';

/**
 * Custom storage adapter that uses the server API instead of localStorage.
 * This allows progress to be saved to the filesystem rather than browser storage.
 */
export const createServerStorage = (): StateStorage => {
  return {
    getItem: async (_name: string): Promise<string | null> => {
      try {
        const response = await fetch('/api/progress');
        
        if (!response.ok) {
          console.error('Failed to load progress from server:', response.statusText);
          return null;
        }
        
        const data = await response.json();
        
        // If data is empty, return null
        if (Object.keys(data).length === 0) {
          return null;
        }
        
        // Return the data as a JSON string (Zustand expects string)
        return JSON.stringify(data);
      } catch (error) {
        console.error('Error loading progress:', error);
        return null;
      }
    },
    
    setItem: async (_name: string, value: string): Promise<void> => {
      try {
        const data = JSON.parse(value);
        
        const response = await fetch('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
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
        // Save an empty object to clear progress
        const response = await fetch('/api/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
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
