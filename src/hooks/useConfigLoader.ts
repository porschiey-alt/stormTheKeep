import { useEffect, useRef } from 'react';
import { useConfigStore, type CopilotStatus } from '@/stores/configStore';
import { useGameStore } from '@/stores/gameStore';
import type { StormTheKeepConfig } from '@/types/config';
import type { Quest } from '@/types/quest';
import type { AgentId } from '@/types/agent';

const CONFIG_PATH = '/api/config';
const QUESTS_PATH = '/api/quests';
const STATUS_PATH = '/api/status';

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
    loadingStage,
    copilotStatus,
    setLoading,
    setLoaded,
    setError,
    setConfig,
    setQuests,
    setLoadingStage,
    setCopilotStatus,
    agents,
    setAgents,
  } = useConfigStore();
  
  const { unlockAgent, markCopilotLoginChecked } = useGameStore();
  
  // Track if we've started loading to prevent duplicate calls
  const loadingStarted = useRef(false);

  useEffect(() => {
    if (isLoaded || loadingStarted.current) return;
    loadingStarted.current = true;

    async function loadConfig() {
      // Wait for Zustand persist middleware to finish hydrating from server storage.
      // This prevents reading stale initial state (e.g., empty party) and avoids
      // overwriting saved progress with default values during config initialization.
      if (!useGameStore.persist.hasHydrated()) {
        await new Promise<void>((resolve) => {
          useGameStore.persist.onFinishHydration(() => resolve());
        });
      }

      setLoading(true);
      setError(null);
      setLoadingStage('connecting');

      try {
        // Stage 1: Load main config with retry
        setLoadingStage('config');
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

        // Stage 2: Load quests with retry
        setLoadingStage('quests');
        const questsResponse = await fetchWithRetry(QUESTS_PATH);
        if (!questsResponse.ok) {
          throw new Error(`Failed to load quests: ${questsResponse.statusText}`);
        }
        const quests: Quest[] = await questsResponse.json();
        setQuests(quests);

        // Stage 3: Check Copilot ACP availability AND create initial session (critical!)
        setLoadingStage('copilot');
        try {
          // Check if we should verify login (first time only)
          // Read current state directly from the store (not from stale closure)
          // since hydration may have restored the login check flag after initial render.
          const shouldCheckLogin = !useGameStore.getState().hasCheckedCopilotLogin;
          const statusUrl = shouldCheckLogin ? `${STATUS_PATH}?checkLogin=true` : STATUS_PATH;
          
          // Use longer timeout for Copilot check since it includes session creation
          const statusResponse = await fetchWithRetry(statusUrl, undefined, 15, 2000);
          if (statusResponse.ok) {
            const status = await statusResponse.json();
            const copilotStatusResult: CopilotStatus = {
              available: status.copilot?.available ?? false,
              mode: status.copilot?.mode ?? 'unavailable',
              sessionReady: status.copilot?.sessionReady ?? false,
              loggedIn: status.copilot?.loggedIn,
              loginMethod: status.copilot?.loginMethod,
              error: status.copilot?.error,
              checked: true,
            };
            setCopilotStatus(copilotStatusResult);
            
            // If we checked login and user is not logged in, throw an error
            if (shouldCheckLogin && copilotStatusResult.loggedIn === false) {
              throw new Error(
                'GitHub Copilot CLI is not logged in.\n\n' +
                'Storm the Keep requires you to be authenticated with GitHub Copilot CLI.\n\n' +
                'To authenticate, you can (in order of precedence):\n' +
                '1. Set the GITHUB_TOKEN, GH_TOKEN, or COPILOT_GITHUB_TOKEN environment variable\n' +
                '2. Authenticate with GitHub CLI by running: gh auth login\n' +
                '3. Run `copilot` in your terminal and use the `/login` command within the Copilot CLI interface\n\n' +
                'After authenticating, restart the Storm the Keep server.'
              );
            }
            
            // Mark that we've checked login (only if we actually checked it)
            if (shouldCheckLogin) {
              markCopilotLoginChecked();
            }
            
            // If Copilot ACP is not available, throw an error to block the app
            if (!copilotStatusResult.available) {
              throw new Error(
                'GitHub Copilot CLI is not available.\n\n' +
                'Storm the Keep requires GitHub Copilot CLI to be installed and authenticated.\n\n' +
                'To install GitHub Copilot CLI:\n' +
                '  • Windows: winget install GitHub.Copilot\n' +
                '  • macOS: brew install github-copilot-cli\n' +
                '  • Other: npm install -g @githubnext/github-copilot-cli\n\n' +
                'After installing:\n' +
                '  1. Launch Copilot CLI in a new terminal by running: copilot\n' +
                '  2. Authenticate using the /login command within the CLI\n' +
                '  3. Restart the Storm the Keep server\n\n' +
                'For more information, visit: https://docs.github.com/en/copilot/using-github-copilot/using-github-copilot-in-the-command-line'
              );
            }
            
            // If Copilot is available but session failed to start, also block
            if (!copilotStatusResult.sessionReady) {
              throw new Error(
                'GitHub Copilot CLI is installed but failed to start an ACP session.\n\n' +
                'This could mean:\n' +
                '1. Your Copilot CLI is not installed correctly\n' +
                '   → Try reinstalling:\n' +
                '     • Windows: winget install GitHub.Copilot\n' +
                '     • macOS: brew install github-copilot-cli\n' +
                '     • Other: npm install -g @githubnext/github-copilot-cli\n' +
                '2. Your Copilot CLI authentication has expired\n' +
                '   → Run `copilot` in your terminal and use the /login command\n' +
                '3. There is a network issue connecting to GitHub\n' +
                '   → Check your internet connection and firewall settings\n\n' +
                'Please check the server logs for more details and restart the server after fixing the issue.'
              );
            }
          } else {
            throw new Error('Failed to check Copilot status');
          }
        } catch (statusError) {
          // Re-throw if it's our custom error about Copilot not being available or session not ready
          if (statusError instanceof Error && (
            statusError.message.includes('GitHub Copilot CLI') ||
            statusError.message.includes('ACP session')
          )) {
            throw statusError;
          }
          // Otherwise, mark as unavailable but allow the error to be shown
          setCopilotStatus({
            available: false,
            mode: 'unavailable',
            sessionReady: false,
            error: statusError instanceof Error ? statusError.message : 'Unknown error',
            checked: true,
          });
          throw new Error(
            'Failed to verify GitHub Copilot CLI availability.\n\n' +
            'Error: ' + (statusError instanceof Error ? statusError.message : 'Unknown error')
          );
        }

        // Unlock first agent if not already unlocked
        // Read current state directly from the store (not from stale closure)
        // since hydration may have restored saved progress after the initial render.
        const currentParty = useGameStore.getState().party;
        if (currentParty.unlockedAgents.length === 0) {
          unlockAgent('lorekeeper');
        }

        setLoadingStage('ready');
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

  return { isLoading, isLoaded, error, loadingStage, copilotStatus };
}
