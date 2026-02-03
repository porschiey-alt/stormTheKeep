import { useEffect, useRef } from 'react';
import { useConfigStore } from '@/stores/configStore';
import { useGameStore } from '@/stores/gameStore';
import type { StormTheKeepConfig } from '@/types/config';
import type { Quest } from '@/types/quest';
import type { AgentId } from '@/types/agent';

const CONFIG_PATH = '/api/config';
const QUESTS_PATH = '/api/quests';

// Retry configuration
const MAX_RETRIES = 5;
const INITIAL_RETRY_DELAY = 500; // ms
const MAX_RETRY_DELAY = 5000; // ms

/**
 * Fetch with retry logic and exponential backoff.
 * Handles server startup race conditions gracefully.
 */
async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retries = MAX_RETRIES,
  delay = INITIAL_RETRY_DELAY
): Promise<Response> {
  try {
    const response = await fetch(url, options);
    
    // Retry on 5xx errors (server not ready)
    if (response.status >= 500 && retries > 0) {
      console.log(`Server returned ${response.status}, retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(
        url,
        options,
        retries - 1,
        Math.min(delay * 2, MAX_RETRY_DELAY)
      );
    }
    
    return response;
  } catch (error) {
    // Retry on network errors (server not started yet)
    if (retries > 0 && error instanceof TypeError) {
      console.log(`Network error, retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(
        url,
        options,
        retries - 1,
        Math.min(delay * 2, MAX_RETRY_DELAY)
      );
    }
    throw error;
  }
}

export function useConfigLoader() {
  const { 
    isLoading, 
    isLoaded, 
    error, 
    setLoading, 
    setLoaded, 
    setError, 
    setConfig, 
    setQuests,
    agents,
    setAgents,
  } = useConfigStore();
  
  const { unlockAgent, party } = useGameStore();
  
  // Track if we've started loading to prevent duplicate calls
  const loadingStarted = useRef(false);

  useEffect(() => {
    if (isLoaded || loadingStarted.current) return;
    loadingStarted.current = true;

    async function loadConfig() {
      setLoading(true);
      setError(null);

      try {
        // Load main config with retry
        const configResponse = await fetchWithRetry(CONFIG_PATH);
        if (!configResponse.ok) {
          throw new Error(`Failed to load config: ${configResponse.statusText}`);
        }
        const config: StormTheKeepConfig = await configResponse.json();
        setConfig(config);

        // Apply agent overrides if any
        if (config.agents) {
          const updatedAgents = { ...agents };
          for (const [agentId, overrides] of Object.entries(config.agents)) {
            if (overrides && updatedAgents[agentId as AgentId]) {
              updatedAgents[agentId as AgentId] = {
                ...updatedAgents[agentId as AgentId],
                ...overrides,
              };
            }
          }
          setAgents(updatedAgents);
        }

        // Load quests with retry
        const questsResponse = await fetchWithRetry(QUESTS_PATH);
        if (!questsResponse.ok) {
          throw new Error(`Failed to load quests: ${questsResponse.statusText}`);
        }
        const quests: Quest[] = await questsResponse.json();
        setQuests(quests);

        // Unlock first agent if not already unlocked
        if (party.unlockedAgents.length === 0) {
          unlockAgent('lorekeeper');
        }

        setLoaded(true);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error loading config';
        setError(message);
        console.error('Config loading error:', err);
        loadingStarted.current = false; // Allow retry on manual refresh
      } finally {
        setLoading(false);
      }
    }

    loadConfig();
  }, [isLoaded]);

  return { isLoading, isLoaded, error };
}
