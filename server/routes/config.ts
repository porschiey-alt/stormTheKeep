import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { resolveConfigPath } from '../utils/configPath.js';
import { getAgentIds } from '../services/agentRegistry.js';

export const configRouter = Router();

// GET /api/config - Load main configuration
configRouter.get('/', async (_req, res) => {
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
configRouter.get('/quests', async (_req, res) => {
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
