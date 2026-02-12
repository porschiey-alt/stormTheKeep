// Note: OTEL auto-instrumentation has been removed in favor of custom event tracking
// via Application Insights SDK. Telemetry is configured in config.json under "stkTelemetry".

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs/promises';
import { createServer } from 'http';
import { initWebSocket } from './websocket.js';
import { copilotBridge } from './services/copilotBridge.js';
import { getConfigPaths, resolveConfigPath, getConfigRoot } from './utils/configPath.js';
import { getAgentIds } from './services/agentRegistry.js';
import { readProgress, writeProgress } from './utils/progressPath.js';
import { backendTelemetry } from './services/telemetry.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Create HTTP server for both Express and WebSocket
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// GET /api/config - Load main configuration
app.get('/api/config', async (_req, res) => {
  try {
    const configPath = await resolveConfigPath('config.json');
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);
    
    res.json(config);
  } catch (error) {
    console.error('Error loading config:', error);
    res.status(500).json({ 
      error: 'Failed to load configuration',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/quests - Load all quests
app.get('/api/quests', async (_req, res) => {
  try {
    const questsPath = await resolveConfigPath('quests');

    const quests: unknown[] = [];
    const agentDirs = await fs.readdir(questsPath);

    for (const agentDir of agentDirs) {
      const agentPath = path.join(questsPath, agentDir);
      const stat = await fs.stat(agentPath);
      
      if (stat.isDirectory()) {
        const questFiles = await fs.readdir(agentPath);
        
        for (const questFile of questFiles) {
          if (questFile.endsWith('.json')) {
            const questData = await fs.readFile(path.join(agentPath, questFile), 'utf-8');
            const quest = JSON.parse(questData);
            quests.push(quest);
          }
        }
      }
    }

    // Sort by agent then order
    quests.sort((a: any, b: any) => {
      if (a.agent !== b.agent) {
        const order = getAgentIds();
        return order.indexOf(a.agent) - order.indexOf(b.agent);
      }
      return a.order - b.order;
    });

    res.json(quests);
  } catch (error) {
    console.error('Error loading quests:', error);
    res.status(500).json({ 
      error: 'Failed to load quests',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/verify - Verify quest completion
app.post('/api/verify', async (req, res) => {
  const { verification } = req.body;

  try {
    // For now, manual verification always succeeds
    if (verification?.type === 'manual') {
      res.json({
        success: true,
        message: 'Manual verification accepted',
      });
      return;
    }

    // For other types, we'd need to implement the verification logic
    // For now, return a simple success for demo purposes
    res.json({
      success: true,
      message: 'Verification passed',
    });
  } catch (error) {
    res.json({
      success: false,
      message: 'Verification failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// GET /api/progress - Load player progress
app.get('/api/progress', async (_req, res) => {
  try {
    const progress = await readProgress();
    
    if (progress === null) {
      // No progress file exists yet, return empty state
      res.json({});
    } else {
      res.json(progress);
    }
  } catch (error) {
    console.error('Error loading progress:', error);
    res.status(500).json({
      error: 'Failed to load progress',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/progress - Save player progress
app.post('/api/progress', async (req, res) => {
  try {
    const progressData = req.body;
    
    // Basic validation to ensure we have an object
    if (!progressData || typeof progressData !== 'object' || Array.isArray(progressData)) {
      res.status(400).json({
        success: false,
        error: 'Invalid progress data format',
      });
      return;
    }
    
    // Server-side safeguard: prevent client-side race conditions from overwriting
    // saved progress with empty/initial state. This handles cases where:
    // - Vite client starts before Express server, fails to load progress, then saves defaults
    // - HMR reload creates a new Zustand store that persists defaults before hydrating
    // - Multiple concurrent clients or browser tabs send conflicting state
    const existingProgress = await readProgress() as any;
    const incomingState = (progressData as any)?.state;
    
    if (existingProgress?.state) {
      const existingState = existingProgress.state;
      const existingHasProgress = (
        existingState.player?.name ||
        existingState.player?.totalXP > 0 ||
        (existingState.quests?.completed?.length > 0)
      );
      const incomingHasProgress = (
        incomingState?.player?.name ||
        incomingState?.player?.totalXP > 0 ||
        (incomingState?.quests?.completed?.length > 0)
      );
      
      // If existing progress has meaningful data but incoming does not,
      // reject the write to prevent data loss.
      if (existingHasProgress && !incomingHasProgress) {
        console.warn(
          '[progress] Blocked save that would overwrite progress:',
          `existing player="${existingState.player?.name}", completed=${existingState.quests?.completed?.length}`,
          `→ incoming player="${incomingState?.player?.name}", completed=${incomingState?.quests?.completed?.length}`
        );
        res.json({
          success: true,
          message: 'Progress save skipped (would overwrite existing progress with empty state)',
          skipped: true,
        });
        return;
      }
    }
    
    await writeProgress(progressData);
    
    res.json({
      success: true,
      message: 'Progress saved successfully'
    });
  } catch (error) {
    console.error('Error saving progress:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save progress',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// DELETE /api/progress - Explicit progress reset
// This bypasses the server-side safeguard that prevents accidental overwrites.
// Used when the player intentionally resets their progress.
app.delete('/api/progress', async (_req, res) => {
  try {
    console.log('[progress] Explicit progress reset requested');
    await writeProgress({});
    res.json({
      success: true,
      message: 'Progress reset successfully',
    });
  } catch (error) {
    console.error('Error resetting progress:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reset progress',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// GET /api/status - Check Copilot ACP availability and create initial session
app.get('/api/status', async (req, res) => {
  try {
    // Check if this is a first-time check (should verify login)
    const checkLogin = req.query.checkLogin === 'true';
    
    // Check Copilot ACP availability (this may take a few seconds on first call)
    const copilotAvailable = await copilotBridge.checkCopilotAvailable();
    
    if (!copilotAvailable) {
      res.json({
        copilot: {
          available: false,
          mode: 'unavailable',
          sessionReady: false,
        },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    
    // Check login status if this is a first-time check
    let loginStatus: { loggedIn: boolean; method?: string; error?: string } = { loggedIn: true, method: 'not checked' };
    if (checkLogin) {
      loginStatus = await copilotBridge.checkCopilotLoggedIn();
      
      // If not logged in, return early with login error
      if (!loginStatus.loggedIn) {
        res.json({
          copilot: {
            available: copilotAvailable,
            mode: 'unavailable',
            sessionReady: false,
            loggedIn: false,
            error: loginStatus.error || 'Not logged in to GitHub Copilot CLI',
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
    }
    
    // Actually create an ACP session for lorekeeper (the first agent) to verify it works
    // This ensures the loading screen waits until a real ACP session is established
    console.log('Creating initial ACP session for lorekeeper...');
    const sessionReady = await copilotBridge.initializeSession('lorekeeper');
    
    if (sessionReady) {
      console.log('Initial ACP session ready');
    } else {
      console.log('Failed to create initial ACP session');
    }
    
    res.json({
      copilot: {
        available: copilotAvailable,
        mode: copilotAvailable ? 'acp' : 'unavailable',
        sessionReady,
        loggedIn: loginStatus.loggedIn,
        loginMethod: loginStatus.method,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error checking Copilot status:', error);
    res.json({
      copilot: {
        available: false,
        mode: 'unavailable',
        sessionReady: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: new Date().toISOString(),
    });
  }
});

// Start server with WebSocket support
async function startServer() {
  const { parentPath, examplePath } = getConfigPaths();
  
  // Initialize telemetry with repository context
  await backendTelemetry.initialize();
  
  // Set the working directory for copilot bridge to the repo root (parent of config dir)
  const configRoot = await getConfigRoot();
  copilotBridge.setWorkingDirectory(configRoot);
  
  // Initialize WebSocket server for CLI
  await initWebSocket(server);
  
  server.listen(PORT, () => {
    console.log(`Storm the Keep server running on http://localhost:${PORT}`);
    console.log(`WebSocket CLI available at ws://localhost:${PORT}/ws/cli`);
    console.log(`Looking for config in: ${parentPath}`);
    console.log(`Fallback to example: ${examplePath}`);
  });
}

startServer().catch(console.error);

export default app;
