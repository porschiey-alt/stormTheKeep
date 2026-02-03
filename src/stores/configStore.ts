import { create } from 'zustand';
import type { StormTheKeepConfig, DEFAULT_CONFIG } from '@/types/config';
import type { Quest } from '@/types/quest';
import type { Agent, AgentId, DEFAULT_AGENTS } from '@/types/agent';

interface ConfigStore {
  // State
  config: StormTheKeepConfig | null;
  quests: Quest[];
  agents: Record<AgentId, Agent>;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  setConfig: (config: StormTheKeepConfig) => void;
  setQuests: (quests: Quest[]) => void;
  setAgents: (agents: Record<AgentId, Agent>) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setLoaded: (loaded: boolean) => void;
  
  // Selectors
  getQuestsByAgent: (agentId: AgentId) => Quest[];
  getQuestById: (questId: string) => Quest | undefined;
  getAgent: (agentId: AgentId) => Agent;
}

const defaultAgents: Record<AgentId, Agent> = {
  lorekeeper: {
    id: 'lorekeeper',
    name: 'The Lorekeeper',
    title: 'Keeper of Ancient Knowledge',
    description: 'Too tired to do the work himself, but more than happy to tell you if you\'ve done it correctly and answer questions about why and how things work.',
    portrait: '/assets/agents/lorekeeper.png',
    unlockMessage: 'The Lorekeeper emerges from the shadows, ancient tome in hand. "Ah, a new seeker of knowledge! Let me guide you through the mysteries of this realm..."',
    rpiPhase: 'research',
    roocodeMode: 'ask',
    abilities: [
      { id: 'explain', name: 'Explain Code', description: 'Explains what code does and why', unlockLevel: 1 },
      { id: 'connections', name: 'Show Connections', description: 'Reveals how code pieces connect', unlockLevel: 2 },
      { id: 'history', name: 'Tell History', description: 'Explains the history and reasoning behind decisions', unlockLevel: 3 },
    ],
  },
  blacksmith: {
    id: 'blacksmith',
    name: 'The Blacksmith',
    title: 'Forger of Pull Requests',
    description: 'Helps you submit and create your PRs. You or others have sourced the code, but he\'ll help you publish it. He "battle tests" your code, ensuring it has tests and everything needed.',
    portrait: '/assets/agents/blacksmith.png',
    unlockMessage: 'The Blacksmith looks up from the forge, hammer still glowing. "Ready to temper your code in the fires of review? Let\'s make it production-ready!"',
    rpiPhase: 'implement',
    roocodeMode: 'code',
    abilities: [
      { id: 'pr-create', name: 'Create PR', description: 'Helps create well-structured pull requests', unlockLevel: 1 },
      { id: 'test-forge', name: 'Forge Tests', description: 'Ensures code has proper test coverage', unlockLevel: 2 },
      { id: 'review-prep', name: 'Prepare for Review', description: 'Prepares code for peer review', unlockLevel: 3 },
    ],
  },
  boredguy: {
    id: 'boredguy',
    name: 'The Bored Guy',
    title: 'Master of Tedious Arts',
    description: 'Has been studying unit tests and boilerplating all his life. Would honestly rather do the tedious work that others don\'t get joy out of.',
    portrait: '/assets/agents/boredguy.png',
    unlockMessage: 'The Bored Guy yawns and stretches. "Oh, you have repetitive work? Finally, something to do! I live for the mundane..."',
    rpiPhase: 'implement',
    roocodeMode: 'code',
    abilities: [
      { id: 'unit-tests', name: 'Write Unit Tests', description: 'Creates comprehensive unit tests', unlockLevel: 1 },
      { id: 'scaffold', name: 'Scaffold Code', description: 'Generates boilerplate and scaffolding', unlockLevel: 2 },
      { id: 'refactor', name: 'Tedious Refactor', description: 'Handles repetitive refactoring tasks', unlockLevel: 3 },
    ],
  },
  protege: {
    id: 'protege',
    name: 'The Protégé',
    title: 'Eager Apprentice',
    description: 'Learning under your expertise. Will help by doing full feature asks and showing you how to delegate work to other party members.',
    portrait: '/assets/agents/protege.png',
    unlockMessage: 'The Protégé bounds up eagerly. "I\'ve been watching and learning! Now I\'m ready to help with bigger tasks. Just point me in the right direction!"',
    rpiPhase: 'all',
    roocodeMode: 'code',
    abilities: [
      { id: 'feature-impl', name: 'Implement Feature', description: 'Implements full features from specs', unlockLevel: 1 },
      { id: 'delegate', name: 'Delegate Tasks', description: 'Knows when to ask other party members for help', unlockLevel: 2 },
      { id: 'independent', name: 'Work Independently', description: 'Can handle complex tasks with minimal guidance', unlockLevel: 3 },
    ],
  },
  wizard: {
    id: 'wizard',
    name: 'The Wizard',
    title: 'Architect of Realms',
    description: 'The Lorekeeper transforms! He\'s been there the whole time! An architect and orchestrator, helping you delegate tasks and design features together.',
    portrait: '/assets/agents/wizard.png',
    unlockMessage: 'The Lorekeeper\'s eyes begin to glow as ancient power swirls around him. "You\'ve grown strong, adventurer. Now, let me reveal my true form... Together, we shall orchestrate greatness!"',
    rpiPhase: 'all',
    roocodeMode: 'architect',
    abilities: [
      { id: 'architect', name: 'Design Architecture', description: 'Plans system architecture and design', unlockLevel: 1 },
      { id: 'orchestrate', name: 'Orchestrate Party', description: 'Coordinates all party members for complex tasks', unlockLevel: 2 },
      { id: 'transform', name: 'Transform Workflow', description: 'Adapts RPI to work with the entire party', unlockLevel: 3 },
    ],
  },
};

const defaultConfig: StormTheKeepConfig = {
  repo: {
    name: 'Unknown Repository',
    description: 'A mysterious codebase awaits your exploration...',
    welcomeMessage: 'Welcome, brave developer! Your journey begins here.',
    techStack: [],
  },
  progression: {
    questsPerAgent: 5,
    allowSkip: false,
    showLockedQuests: true,
  },
  aiIntegration: {
    provider: 'none',
  },
};

export const useConfigStore = create<ConfigStore>((set, get) => ({
  // Initial state
  config: null,
  quests: [],
  agents: defaultAgents,
  isLoaded: false,
  isLoading: false,
  error: null,
  
  // Actions
  setConfig: (config) => set({ config }),
  
  setQuests: (quests) => set({ quests }),
  
  setAgents: (agents) => set({ agents }),
  
  setLoading: (isLoading) => set({ isLoading }),
  
  setError: (error) => set({ error }),
  
  setLoaded: (isLoaded) => set({ isLoaded }),
  
  // Selectors
  getQuestsByAgent: (agentId) => {
    return get().quests
      .filter((q) => q.agent === agentId)
      .sort((a, b) => a.order - b.order);
  },
  
  getQuestById: (questId) => {
    return get().quests.find((q) => q.id === questId);
  },
  
  getAgent: (agentId) => {
    return get().agents[agentId];
  },
}));
