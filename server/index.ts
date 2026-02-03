import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { createServer } from 'http';
import { initWebSocket } from './websocket.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Create HTTP server for both Express and WebSocket
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// Path to parent repo's stormthekeep config directory
const getConfigPath = () => {
  // First try parent repo path (when used as submodule)
  const parentPath = path.resolve(__dirname, '../../stormthekeep');
  // Fallback to example config for development
  const examplePath = path.resolve(__dirname, '../example-config');
  return { parentPath, examplePath };
};

// GET /api/config - Load main configuration
app.get('/api/config', async (_req, res) => {
  const { parentPath, examplePath } = getConfigPath();
  
  try {
    let configPath = path.join(parentPath, 'config.json');
    
    try {
      await fs.access(configPath);
    } catch {
      configPath = path.join(examplePath, 'config.json');
    }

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
  const { parentPath, examplePath } = getConfigPath();
  
  try {
    let questsPath = path.join(parentPath, 'quests');
    
    try {
      await fs.access(questsPath);
    } catch {
      questsPath = path.join(examplePath, 'quests');
    }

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
        const order = ['lorekeeper', 'blacksmith', 'boredguy', 'protege', 'wizard'];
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

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server with WebSocket support
async function startServer() {
  // Initialize WebSocket server for CLI
  await initWebSocket(server);
  
  server.listen(PORT, () => {
    console.log(`⚔️  Storm the Keep server running on http://localhost:${PORT}`);
    console.log(`🔌 WebSocket CLI available at ws://localhost:${PORT}/ws/cli`);
    console.log(`📁 Looking for config in: ${path.resolve(__dirname, '../stormthekeep')}`);
    console.log(`📁 Fallback to example: ${path.resolve(__dirname, '../example-config')}`);
  });
}

startServer().catch(console.error);

export default app;
