/** @type {import('tailwindcss').Config} */

/**
 * Helper that produces a Tailwind color value function supporting opacity modifiers.
 * When Tailwind encounters `bg-stone-800/90`, it calls this function with an `opacityValue`,
 * enabling `rgb(var(--color-background-800) / 0.9)`.
 *
 * The CSS custom properties must store space-separated RGB channels, e.g. `41 37 36`.
 */
function withOpacity(variableName) {
  return ({ opacityValue }) => {
    if (opacityValue !== undefined) {
      return `rgb(var(${variableName}) / ${opacityValue})`;
    }
    return `rgb(var(${variableName}))`;
  };
}

/**
 * Generate a full 50-900 color scale using CSS custom properties with opacity support.
 */
function colorScale(prefix) {
  const scale = {};
  for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]) {
    scale[shade] = withOpacity(`--color-${prefix}-${shade}`);
  }
  return scale;
}

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Theme-aware colors via CSS custom properties (support opacity modifiers)
        primary: colorScale('primary'),
        secondary: colorScale('secondary'),
        'theme-bg': colorScale('background'),
        'theme-text': colorScale('text'),

        // Backward-compatible named aliases (map to theme variables)
        parchment: colorScale('text'),
        royal: colorScale('secondary'),
        arcane: colorScale('primary'),
        stone: colorScale('background'),
      },
      fontFamily: {
        medieval: 'var(--font-heading)',
        heading: 'var(--font-heading)',
        body: 'var(--font-body)',
        ui: 'var(--font-ui)',
        mono: 'var(--font-monospace)',
      },
      backgroundImage: {
        'parchment-texture': "url('/assets/textures/parchment.png')",
        'stone-texture': "url('/assets/textures/stone.png')",
      },
      boxShadow: {
        'inner-glow': 'var(--shadow-inner-glow)',
        'outer-glow': 'var(--shadow-glow)',
        'theme-sm': 'var(--shadow-sm)',
        'theme-md': 'var(--shadow-md)',
        'theme-lg': 'var(--shadow-lg)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
      animation: {
        shimmer: 'shimmer 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
