import { useThemeContext } from '@/contexts/ThemeContext';

/**
 * Convenience hook for accessing the theme system.
 * Re-exports `useThemeContext` with a shorter name.
 *
 * @example
 * ```tsx
 * const { currentTheme, setTheme } = useTheme();
 * ```
 */
export function useTheme() {
  return useThemeContext();
}
