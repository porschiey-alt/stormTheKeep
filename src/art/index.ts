// Quest art images - scenic backgrounds for various screens and quests
// These images are the same size/dimensions as mainart.png

import type { Theme } from '@/types/theme';

import questArt_abandonedFarm from './questArt_abandonedFarm.png';
import questArt_beach from './questArt_beach.png';
import questArt_cliffside from './questArt_cliffside.png';
import questArt_desertOasis from './questArt_desertOasis.png';
import questArt_forest from './questArt_forest.png';
import questArt_keepCamp from './questArt_keepCamp.png';
import questArt_mountainRiver from './questArt_mountainRiver.png';
import questArt_nightTime from './questArt_nightTime.png';
import mainart from './mainart.png';

// Export individual art pieces
export {
  questArt_abandonedFarm,
  questArt_beach,
  questArt_cliffside,
  questArt_desertOasis,
  questArt_forest,
  questArt_keepCamp,
  questArt_mountainRiver,
  questArt_nightTime,
  mainart,
};

// Array of all quest art for random selection or cycling
export const questArtCollection = [
  questArt_abandonedFarm,
  questArt_beach,
  questArt_cliffside,
  questArt_desertOasis,
  questArt_forest,
  questArt_keepCamp,
  questArt_mountainRiver,
  questArt_nightTime,
];

// Art pieces mapped by theme/mood for contextual selection
export const questArtByTheme = {
  exploration: [questArt_forest, questArt_mountainRiver, questArt_cliffside],
  mystery: [questArt_abandonedFarm, questArt_nightTime],
  relaxation: [questArt_beach, questArt_desertOasis],
  adventure: [questArt_keepCamp, questArt_cliffside, questArt_mountainRiver],
  nature: [questArt_forest, questArt_beach, questArt_mountainRiver],
} as const;

// Art pieces mapped by agent for thematic consistency (default/arcane-rpg fallback)
export const questArtByAgent = {
  lorekeeper: questArt_forest,      // Research in the forest of knowledge
  blacksmith: questArt_keepCamp,    // Working at the camp forge
  boredguy: questArt_desertOasis,   // Taking it easy at the oasis
  protege: questArt_cliffside,      // Climbing to new heights
  wizard: questArt_nightTime,       // Mystical night magic
} as const;

// Default agent portrait paths (fallback when theme has no agent art)
export const defaultAgentPortraits: Record<string, string> = {
  lorekeeper: '/assets/wizard.png',
  blacksmith: '/assets/blacksmith.png',
  boredguy: '/assets/boredguy.png',
  protege: '/assets/trainee.png',
  wizard: '/assets/wizard.png',
};

// ─── Theme-aware art helpers ─────────────────────────────────────────

/**
 * Get the main art image for a theme. Falls back to the default arcane-rpg mainart.
 */
export function getThemeMainArt(theme: Theme): string {
  return theme.assets.mainArt || mainart;
}

/**
 * Get a deterministic quest art piece for a given ID, preferring theme quest art
 * when available. Falls back to the built-in quest art collection.
 */
export function getThemeArtForId(theme: Theme, id: string): string {
  const themeQuestArt = Object.values(theme.assets.questArt);
  if (themeQuestArt.length > 0) {
    const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return themeQuestArt[hash % themeQuestArt.length];
  }
  return getArtForId(id);
}

/**
 * Get the agent-specific banner art for a theme. Uses theme quest art spread
 * across agents deterministically, falling back to the built-in questArtByAgent map.
 */
export function getThemeArtForAgent(theme: Theme, agentId: string): string {
  const themeQuestArt = Object.values(theme.assets.questArt);
  if (themeQuestArt.length > 0) {
    const hash = agentId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return themeQuestArt[hash % themeQuestArt.length];
  }
  return questArtByAgent[agentId as keyof typeof questArtByAgent] || mainart;
}

/**
 * Get the agent portrait path for a theme. Falls back to default portraits.
 */
export function getThemeAgentPortrait(theme: Theme, agentId: string): string {
  const themePortrait = theme.assets.agents[agentId];
  if (themePortrait) {
    return themePortrait;
  }
  return defaultAgentPortraits[agentId] || '/assets/wizard.png';
}

// ─── Legacy helpers (non-theme-aware) ────────────────────────────────

// Get a deterministic art piece based on a string (e.g., quest ID)
export function getArtForId(id: string): string {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return questArtCollection[hash % questArtCollection.length];
}

// Get art for a specific agent
export function getArtForAgent(agentId: keyof typeof questArtByAgent): string {
  return questArtByAgent[agentId] || mainart;
}
