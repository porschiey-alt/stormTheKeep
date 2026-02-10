import type { AgentId } from './agent';

/**
 * Color scale with 10 shades from lightest (50) to darkest (900)
 */
export interface ColorScale {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
}

/**
 * Theme color palette
 */
export interface ThemeColors {
  /** Main theme color (9 shades) */
  primary: ColorScale;
  /** Accent color */
  secondary: ColorScale;
  /** Background colors */
  background: ColorScale;
  /** Text colors */
  text: ColorScale;

  /** Semantic colors */
  success: string;
  warning: string;
  error: string;
  info: string;

  /** Special effects */
  glow: string;
  shadow: string;
}

/**
 * Theme font families
 */
export interface ThemeFonts {
  /** Font for h1-h6 and titles */
  heading: string;
  /** Font for body text */
  body: string;
  /** Font for UI elements */
  ui: string;
  /** Font for code */
  monospace: string;
}

/**
 * Theme visual effects
 */
export interface ThemeEffects {
  boxShadow: {
    sm: string;
    md: string;
    lg: string;
    glow: string;
    innerGlow: string;
  };
  textShadow: {
    default: string;
    glow: string;
  };
  borderRadius: {
    sm: string;
    md: string;
    lg: string;
  };
  animations: Record<string, string>;
}

/**
 * Theme asset paths
 */
export interface ThemeAssets {
  /** App logo/icon */
  logo: string;
  /** Main background art */
  mainArt: string;
  /** Quest-specific art keyed by quest ID */
  questArt: Record<string, string>;
  /** Agent portrait paths keyed by agent ID */
  agents: Record<string, string>;
  /** UI element textures */
  textures?: {
    background?: string;
    panel?: string;
    button?: string;
  };
  /** Custom icons */
  icons?: Record<string, string>;
}

/**
 * Theme-specific agent customization
 */
export interface ThemeAgent {
  /** Agent's display name */
  name: string;
  /** Agent's title/role */
  title: string;
  /** Path to portrait image */
  portrait: string;
  /** Custom unlock message */
  unlockMessage?: string;
}

/**
 * All theme agents keyed by agent ID
 */
export type ThemeAgents = Record<AgentId, ThemeAgent>;

/**
 * Theme UI component overrides
 */
export interface ThemeUI {
  panel: {
    className: string;
    style?: React.CSSProperties;
  };
  button: {
    primary: string;
    secondary: string;
    accent: string;
  };
  input: {
    className: string;
  };
  scrollbar: {
    track: string;
    thumb: string;
  };
}

/**
 * Complete theme definition
 */
export interface Theme {
  /** Unique identifier (e.g., 'arcane-rpg') */
  id: string;
  /** Display name (e.g., 'Arcane RPG') */
  name: string;
  /** Theme description */
  description: string;

  /** Color palette */
  colors: ThemeColors;
  /** Font families */
  fonts: ThemeFonts;
  /** Visual effects (shadows, glows, etc.) */
  effects: ThemeEffects;
  /** Image paths and resources */
  assets: ThemeAssets;
  /** Agent names and portraits */
  agents: ThemeAgents;
  /** Component-specific overrides */
  ui: ThemeUI;
}

/**
 * Theme configuration from config.json
 */
export interface ThemeConfigSettings {
  /** Default theme ID */
  default: string;
  /** Whether users can override the theme */
  allowUserOverride: boolean;
  /** List of available theme IDs */
  available: string[];
}

/**
 * User's stored theme preference
 */
export interface UserThemePreference {
  themeId: string;
  customizations?: {
    primaryColor?: string;
    fontSize?: number;
  };
}
