import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  loadRootAgentConfig, 
  loadMergedAgentConfig,
  mergedDefinitionsToObject,
} from './agentConfigMerger';

// Mock the file system and config path utilities
vi.mock('fs/promises', () => ({
  default: {
    readFile: vi.fn(),
    access: vi.fn(),
  },
}));

vi.mock('./agentsParser.js', () => ({
  parseAgentsFile: vi.fn(),
}));

vi.mock('../utils/configPath.js', () => ({
  getConfigPaths: vi.fn(() => ({
    parentPath: '/mock/parent/.stk-config',
    examplePath: '/mock/example-config',
  })),
}));

describe('agentConfigMerger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('loadRootAgentConfig', () => {
    it('should load root agent configuration from JSON', async () => {
      const fs = await import('fs/promises');
      const mockConfig = {
        agents: {
          lorekeeper: {
            role: 'Research Agent',
            permissions: { canEditCode: false, canRunCommands: false },
            rpiPhase: 'research',
          },
        },
        unlockOrder: ['lorekeeper'],
      };
      
      vi.mocked(fs.default.readFile).mockResolvedValue(JSON.stringify(mockConfig));
      
      const config = await loadRootAgentConfig();
      
      expect(config).toEqual(mockConfig);
      expect(config.agents.lorekeeper.role).toBe('Research Agent');
    });

    it('should throw error if root config is missing', async () => {
      const fs = await import('fs/promises');
      vi.mocked(fs.default.readFile).mockRejectedValue(new Error('ENOENT'));
      
      await expect(loadRootAgentConfig()).rejects.toThrow('Root agent configuration is required');
    });
  });

  describe('loadMergedAgentConfig', () => {
    it('should merge root and repo agent definitions', async () => {
      const fs = await import('fs/promises');
      const { parseAgentsFile } = await import('./agentsParser.js');
      
      // Mock root config
      const mockRootConfig = {
        agents: {
          lorekeeper: {
            role: 'Research Agent',
            permissions: { canEditCode: false, canRunCommands: false },
            rpiPhase: 'research' as const,
          },
        },
        unlockOrder: ['lorekeeper'],
      };
      
      vi.mocked(fs.default.readFile).mockResolvedValue(JSON.stringify(mockRootConfig));
      
      // Mock root definitions
      const mockRootDefinitions = new Map([
        ['research-agent', {
          name: 'Research Agent',
          description: 'Generic research agent',
          prompt: 'You are a research agent with core guidelines.',
          tools: [],
        }],
      ]);
      
      // Mock repo definitions
      const mockRepoDefinitions = new Map([
        ['lorekeeper', {
          name: 'The Lorekeeper',
          description: 'Keeper of ancient knowledge',
          prompt: 'Repository-specific personality and context.',
          tools: [],
        }],
      ]);
      
      let callCount = 0;
      vi.mocked(parseAgentsFile).mockImplementation(async () => {
        callCount++;
        return callCount === 1 ? mockRootDefinitions : mockRepoDefinitions;
      });
      
      vi.mocked(fs.default.access).mockResolvedValue(undefined);
      
      const result = await loadMergedAgentConfig();
      
      expect(result.definitions.size).toBe(1);
      expect(result.unlockOrder).toEqual(['lorekeeper']);
      
      const lorekeeper = result.definitions.get('lorekeeper');
      expect(lorekeeper).toBeDefined();
      expect(lorekeeper?.name).toBe('The Lorekeeper'); // From repo
      expect(lorekeeper?.role).toBe('Research Agent'); // From root
      expect(lorekeeper?.permissions).toEqual({ canEditCode: false, canRunCommands: false }); // From root
      expect(lorekeeper?.prompt).toContain('You are a research agent'); // Root prompt
      expect(lorekeeper?.prompt).toContain('Repository-specific personality'); // Repo prompt appended
    });
  });

  describe('mergedDefinitionsToObject', () => {
    it('should convert Map to plain object', () => {
      const definitions = new Map([
        ['lorekeeper', {
          name: 'The Lorekeeper',
          description: 'Test',
          prompt: 'Test prompt',
          tools: [],
          role: 'Research Agent',
          permissions: { canEditCode: false, canRunCommands: false },
          rpiPhase: 'research' as const,
        }],
      ]);
      
      const obj = mergedDefinitionsToObject(definitions);
      
      expect(obj).toHaveProperty('lorekeeper');
      expect(obj.lorekeeper.name).toBe('The Lorekeeper');
      expect(obj.lorekeeper.role).toBe('Research Agent');
    });
  });
});
