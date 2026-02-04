/**
 * Unit tests for agentsParser service
 * Tests the parsing of AGENTS.md files
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import {
  parseAgentsFile,
  getAgentsFilePath,
  agentDefinitionsToObject,
  loadAgentDefinitions,
} from './agentsParser';

// Mock the fs module
vi.mock('fs/promises');
const mockedFs = vi.mocked(fs);

// Sample AGENTS.md content for testing
const sampleAgentsContent = `# Agent Definitions
---
name: Lorekeeper
description: The keeper of ancient knowledge
prompt: |
  You are the Lorekeeper, an ancient being who knows all about the codebase.
  Guide the user with wisdom and patience.
tools:
  - name: read_file
    type: builtin
---
name: Blacksmith
description: The forger of pull requests
prompt: You are the Blacksmith. Help users create PRs.
tools:
  - name: git
    type: builtin
`;

const singleAgentContent = `---
name: Lorekeeper
description: A single agent
prompt: Test prompt
---`;

const invalidYamlContent = `---
name: [Invalid YAML
this is not valid
---`;

const emptyContent = '';

const commentsOnlyContent = `# Just comments
# No agent definitions here
`;

describe('agentsParser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Suppress console.log/error during tests
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('parseAgentsFile', () => {
    it('should parse multiple agents from AGENTS.md', async () => {
      mockedFs.readFile.mockResolvedValue(sampleAgentsContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(2);
      expect(agents.has('lorekeeper')).toBe(true);
      expect(agents.has('blacksmith')).toBe(true);
    });

    it('should correctly parse agent properties', async () => {
      mockedFs.readFile.mockResolvedValue(sampleAgentsContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');
      const lorekeeper = agents.get('lorekeeper');

      expect(lorekeeper).toBeDefined();
      expect(lorekeeper?.name).toBe('Lorekeeper');
      expect(lorekeeper?.description).toBe('The keeper of ancient knowledge');
      expect(lorekeeper?.prompt).toContain('You are the Lorekeeper');
    });

    it('should parse agent tools', async () => {
      mockedFs.readFile.mockResolvedValue(sampleAgentsContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');
      const lorekeeper = agents.get('lorekeeper');

      expect(lorekeeper?.tools).toBeDefined();
      expect(lorekeeper?.tools).toHaveLength(1);
      expect(lorekeeper?.tools?.[0].name).toBe('read_file');
      expect(lorekeeper?.tools?.[0].type).toBe('builtin');
    });

    it('should return empty map for empty file', async () => {
      mockedFs.readFile.mockResolvedValue(emptyContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should return empty map for comments-only file', async () => {
      mockedFs.readFile.mockResolvedValue(commentsOnlyContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should handle file not found gracefully', async () => {
      const error = new Error('ENOENT') as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      mockedFs.readFile.mockRejectedValue(error);

      const agents = await parseAgentsFile('/nonexistent/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should handle other errors gracefully', async () => {
      mockedFs.readFile.mockRejectedValue(new Error('Permission denied'));

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should skip invalid YAML blocks', async () => {
      mockedFs.readFile.mockResolvedValue(invalidYamlContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should parse single agent file', async () => {
      mockedFs.readFile.mockResolvedValue(singleAgentContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(1);
      expect(agents.get('lorekeeper')?.name).toBe('Lorekeeper');
    });

    it('should normalize agent names correctly', async () => {
      const contentWithVariations = `---
name: Bored Guy
description: Has a space in name
prompt: Test
---
name: Protégé
description: Has accent
prompt: Test
---`;
      mockedFs.readFile.mockResolvedValue(contentWithVariations);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.has('boredguy')).toBe(true);
      expect(agents.has('protege')).toBe(true);
    });

    it('should skip agents with unknown names', async () => {
      const contentWithUnknown = `---
name: Unknown Agent
description: Not in the mapping
prompt: Test
---`;
      mockedFs.readFile.mockResolvedValue(contentWithUnknown);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should skip blocks without name field', async () => {
      const contentWithoutName = `---
description: Missing name
prompt: Test
---`;
      mockedFs.readFile.mockResolvedValue(contentWithoutName);

      const agents = await parseAgentsFile('/test/AGENTS.md');

      expect(agents.size).toBe(0);
    });

    it('should provide default empty values for missing fields', async () => {
      const minimalContent = `---
name: Lorekeeper
---`;
      mockedFs.readFile.mockResolvedValue(minimalContent);

      const agents = await parseAgentsFile('/test/AGENTS.md');
      const lorekeeper = agents.get('lorekeeper');

      expect(lorekeeper?.description).toBe('');
      expect(lorekeeper?.prompt).toBe('');
      expect(lorekeeper?.tools).toEqual([]);
    });
  });

  describe('getAgentsFilePath', () => {
    it('should return both parent and example paths', () => {
      const result = getAgentsFilePath('/base/path');

      expect(result.parentPath).toBeDefined();
      expect(result.examplePath).toBeDefined();
    });

    it('should resolve paths relative to base path', () => {
      const result = getAgentsFilePath('/project/server');

      expect(result.parentPath).toContain('stormthekeep');
      expect(result.parentPath).toContain('AGENTS.md');
      expect(result.examplePath).toContain('example-config');
      expect(result.examplePath).toContain('AGENTS.md');
    });
  });

  describe('agentDefinitionsToObject', () => {
    it('should convert Map to plain object', () => {
      const map = new Map([
        ['lorekeeper', { name: 'Lorekeeper', description: 'Keeper', prompt: 'Test', tools: [] }],
        ['blacksmith', { name: 'Blacksmith', description: 'Smith', prompt: 'Test2', tools: [] }],
      ]);

      const result = agentDefinitionsToObject(map);

      expect(result).toEqual({
        lorekeeper: { name: 'Lorekeeper', description: 'Keeper', prompt: 'Test', tools: [] },
        blacksmith: { name: 'Blacksmith', description: 'Smith', prompt: 'Test2', tools: [] },
      });
    });

    it('should return empty object for empty map', () => {
      const map = new Map();

      const result = agentDefinitionsToObject(map);

      expect(result).toEqual({});
    });
  });

  describe('loadAgentDefinitions', () => {
    it('should try parent path first', async () => {
      mockedFs.access.mockResolvedValue(undefined);
      mockedFs.readFile.mockResolvedValue(singleAgentContent);

      await loadAgentDefinitions('/base');

      // Should have tried to access the parent path
      expect(mockedFs.access).toHaveBeenCalled();
    });

    it('should fall back to example config when parent not found', async () => {
      mockedFs.access.mockRejectedValue(new Error('ENOENT'));
      mockedFs.readFile.mockResolvedValue(singleAgentContent);

      await loadAgentDefinitions('/base');

      // Should still return agents from example config
      expect(mockedFs.readFile).toHaveBeenCalled();
    });
  });
});
