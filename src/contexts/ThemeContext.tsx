import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Theme } from '@/types/theme';
import { builtInThemes, DEFAULT_THEME_ID, getThemeById } from '@/themes';

const STORAGE_KEY = 'stk-user-theme';

interface ThemeContextValue {
  /** The currently active theme object */
  currentTheme: Theme;
  /** All themes available for selection */
  availableThemes: Theme[];
  /** Switch to a theme by ID */
  setTheme: (themeId: string) => void;
  /** Reset to the default theme (or config-specified default) */
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

/**
 * Converts a hex color string to space-separated RGB channels.
 * E.g. '#3b82f6' → '59 130 246'
 */
function hexToRgbChannels(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `${r} ${g} ${b}`;
}

/**
 * Applies a theme's CSS custom properties to the document root element.
 * Color values are stored as space-separated RGB channels to support
 * Tailwind's opacity modifier syntax (e.g. `bg-stone-800/90`).
 */
function applyThemeToDOM(theme: Theme): void {
  const root = document.documentElement;

  // Primary colors (as RGB channels)
  for (const [shade, color] of Object.entries(theme.colors.primary)) {
    root.style.setProperty(`--color-primary-${shade}`, hexToRgbChannels(color));
  }

  // Secondary colors (as RGB channels)
  for (const [shade, color] of Object.entries(theme.colors.secondary)) {
    root.style.setProperty(`--color-secondary-${shade}`, hexToRgbChannels(color));
  }

  // Background colors (as RGB channels)
  for (const [shade, color] of Object.entries(theme.colors.background)) {
    root.style.setProperty(`--color-background-${shade}`, hexToRgbChannels(color));
  }

  // Text colors (as RGB channels)
  for (const [shade, color] of Object.entries(theme.colors.text)) {
    root.style.setProperty(`--color-text-${shade}`, hexToRgbChannels(color));
  }

  // Semantic colors (full hex — not used with Tailwind opacity)
  root.style.setProperty('--color-success', theme.colors.success);
  root.style.setProperty('--color-warning', theme.colors.warning);
  root.style.setProperty('--color-error', theme.colors.error);
  root.style.setProperty('--color-info', theme.colors.info);

  // Effects (full rgba strings)
  root.style.setProperty('--color-glow', theme.colors.glow);
  root.style.setProperty('--color-shadow', theme.colors.shadow);

  // Fonts
  root.style.setProperty('--font-heading', theme.fonts.heading);
  root.style.setProperty('--font-body', theme.fonts.body);
  root.style.setProperty('--font-ui', theme.fonts.ui);
  root.style.setProperty('--font-monospace', theme.fonts.monospace);

  // Box shadows
  root.style.setProperty('--shadow-sm', theme.effects.boxShadow.sm);
  root.style.setProperty('--shadow-md', theme.effects.boxShadow.md);
  root.style.setProperty('--shadow-lg', theme.effects.boxShadow.lg);
  root.style.setProperty('--shadow-glow', theme.effects.boxShadow.glow);
  root.style.setProperty('--shadow-inner-glow', theme.effects.boxShadow.innerGlow);

  // Text shadows
  root.style.setProperty('--text-shadow', theme.effects.textShadow.default);
  root.style.setProperty('--text-shadow-glow', theme.effects.textShadow.glow);

  // Scrollbar
  root.style.setProperty('--scrollbar-track', theme.ui.scrollbar.track);
  root.style.setProperty('--scrollbar-thumb', theme.ui.scrollbar.thumb);

  // Set theme ID as data attribute for CSS selectors
  root.setAttribute('data-theme', theme.id);
}

interface ThemeProviderProps {
  children: ReactNode;
  /** Override the default theme (e.g., from config.json) */
  defaultThemeId?: string;
  /** Whether users can override the theme via localStorage */
  allowUserOverride?: boolean;
}

/**
 * Provides the current theme to all child components via React context.
 * Applies CSS custom properties to the DOM for Tailwind integration.
 */
export function ThemeProvider({
  children,
  defaultThemeId = DEFAULT_THEME_ID,
  allowUserOverride = true,
}: ThemeProviderProps) {
  const [currentThemeId, setCurrentThemeId] = useState<string>(() => {
    if (allowUserOverride) {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && builtInThemes[stored]) {
        return stored;
      }
    }
    return defaultThemeId;
  });

  const currentTheme = getThemeById(currentThemeId);
  const availableThemes = Object.values(builtInThemes);

  const setTheme = useCallback(
    (themeId: string) => {
      if (!builtInThemes[themeId]) return;
      setCurrentThemeId(themeId);
      if (allowUserOverride) {
        localStorage.setItem(STORAGE_KEY, themeId);
      }
    },
    [allowUserOverride],
  );

  const resetTheme = useCallback(() => {
    setCurrentThemeId(defaultThemeId);
    localStorage.removeItem(STORAGE_KEY);
  }, [defaultThemeId]);

  // Apply theme to DOM whenever it changes
  useEffect(() => {
    applyThemeToDOM(currentTheme);
  }, [currentTheme]);

  return (
    <ThemeContext.Provider value={{ currentTheme, availableThemes, setTheme, resetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook to access the theme context.
 * Must be used within a `<ThemeProvider>`.
 */
export function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
}
