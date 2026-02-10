import type { Theme } from '@/types/theme';
import { arcaneRpgTheme } from './arcane-rpg';
import { cyberpunkTheme } from './cyberpunk';
import { haloTheme } from './halo';
import { finalFantasyTheme } from './final-fantasy';

/**
 * Registry of all built-in themes, keyed by theme ID.
 */
export const builtInThemes: Record<string, Theme> = {
  'arcane-rpg': arcaneRpgTheme,
  'cyberpunk': cyberpunkTheme,
  'halo': haloTheme,
  'final-fantasy': finalFantasyTheme,
};

/** Default theme ID used when no preference is set */
export const DEFAULT_THEME_ID = 'arcane-rpg';

/** Ordered list of all available theme IDs */
export const AVAILABLE_THEME_IDS = Object.keys(builtInThemes);

/**
 * Retrieve a theme by ID, falling back to the default Arcane RPG theme.
 */
export function getThemeById(themeId: string): Theme {
  return builtInThemes[themeId] ?? builtInThemes[DEFAULT_THEME_ID];
}

// Re-export individual themes
export { arcaneRpgTheme } from './arcane-rpg';
export { cyberpunkTheme } from './cyberpunk';
export { haloTheme } from './halo';
export { finalFantasyTheme } from './final-fantasy';
