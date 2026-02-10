import type { Theme } from '@/types/theme';

/**
 * Arcane RPG Theme (Default)
 * Medieval fantasy theme with pixelated art and blue arcane aesthetics.
 */
export const arcaneRpgTheme: Theme = {
  id: 'arcane-rpg',
  name: 'Arcane RPG',
  description: 'Medieval fantasy theme with pixelated art and blue arcane aesthetics. The original Storm the Keep experience.',

  colors: {
    primary: {
      50: '#eef5ff',
      100: '#d9e8ff',
      200: '#bcd8ff',
      300: '#8ec2ff',
      400: '#59a3ff',
      500: '#3b82f6',
      600: '#2563eb',
      700: '#1d4ed8',
      800: '#1e40af',
      900: '#1e3a8a',
    },
    secondary: {
      50: '#f5f3ff',
      100: '#ede9fe',
      200: '#ddd6fe',
      300: '#c4b5fd',
      400: '#a78bfa',
      500: '#8b5cf6',
      600: '#7c3aed',
      700: '#6d28d9',
      800: '#5b21b6',
      900: '#4c1d95',
    },
    background: {
      50: '#fafaf9',
      100: '#f5f5f4',
      200: '#e7e5e4',
      300: '#d6d3d1',
      400: '#a8a29e',
      500: '#78716c',
      600: '#57534e',
      700: '#44403c',
      800: '#292524',
      900: '#1c1917',
    },
    text: {
      50: '#fafafa',
      100: '#f4f4f5',
      200: '#e4e4e7',
      300: '#d4d4d8',
      400: '#a1a1aa',
      500: '#71717a',
      600: '#52525b',
      700: '#3f3f46',
      800: '#27272a',
      900: '#18181b',
    },
    success: '#22c55e',
    warning: '#f59e0b',
    error: '#ef4444',
    info: '#3b82f6',
    glow: 'rgba(59, 130, 246, 0.4)',
    shadow: 'rgba(59, 130, 246, 0.3)',
  },

  fonts: {
    heading: "'MedievalSharp', cursive",
    body: "'Crimson Text', Georgia, serif",
    ui: "'Crimson Text', Georgia, serif",
    monospace: "'Courier New', monospace",
  },

  effects: {
    boxShadow: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
      md: '0 4px 6px rgba(0, 0, 0, 0.3)',
      lg: '0 10px 15px rgba(0, 0, 0, 0.3)',
      glow: '0 0 20px rgba(59, 130, 246, 0.4)',
      innerGlow: 'inset 0 0 20px rgba(59, 130, 246, 0.3)',
    },
    textShadow: {
      default: '0 1px 2px rgba(0, 0, 0, 0.5)',
      glow: '0 0 10px rgba(59, 130, 246, 0.5)',
    },
    borderRadius: {
      sm: '0.25rem',
      md: '0.5rem',
      lg: '0.75rem',
    },
    animations: {
      float: 'float 3s ease-in-out infinite',
      pulseGlow: 'pulse-glow 2s ease-in-out infinite',
      shimmer: 'shimmer 2s infinite',
    },
  },

  assets: {
    logo: '/favicon.svg',
    mainArt: '/assets/mainart.png',
    questArt: {},
    agents: {
      lorekeeper: '/assets/wizard.png',
      blacksmith: '/assets/blacksmith.png',
      boredguy: '/assets/boredguy.png',
      protege: '/assets/trainee.png',
      wizard: '/assets/wizard.png',
    },
    textures: {
      background: '/assets/textures/stone.png',
      panel: '/assets/textures/parchment.png',
    },
  },

  agents: {
    lorekeeper: {
      name: 'The Lorekeeper',
      title: 'Keeper of Ancient Knowledge',
      portrait: '/assets/wizard.png',
      unlockMessage: 'The Lorekeeper emerges from the shadows, ancient tome in hand. "Ah, a new seeker of knowledge! Let me guide you through the mysteries of this realm..."',
    },
    blacksmith: {
      name: 'The Blacksmith',
      title: 'Forger of Pull Requests',
      portrait: '/assets/blacksmith.png',
      unlockMessage: 'The Blacksmith looks up from the forge, hammer still glowing. "Ready to temper your code in the fires of review? Let\'s make it production-ready!"',
    },
    boredguy: {
      name: 'The Bored Guy',
      title: 'Master of Tedious Arts',
      portrait: '/assets/boredguy.png',
      unlockMessage: 'The Bored Guy yawns and stretches. "Oh, you have repetitive work? Finally, something to do! I live for the mundane..."',
    },
    protege: {
      name: 'The Protégé',
      title: 'Eager Apprentice',
      portrait: '/assets/trainee.png',
      unlockMessage: 'The Protégé bounds up eagerly. "I\'ve been watching and learning! Now I\'m ready to help with bigger tasks. Just point me in the right direction!"',
    },
    wizard: {
      name: 'The Wizard',
      title: 'Architect of Realms',
      portrait: '/assets/wizard.png',
      unlockMessage: 'The Lorekeeper\'s eyes begin to glow as ancient power swirls around him. "You\'ve grown strong, adventurer. Now, let me reveal my true form... Together, we shall orchestrate greatness!"',
    },
  },

  ui: {
    panel: {
      className: 'bg-stone-800/90 border-2 border-arcane-700/50 rounded-lg shadow-lg',
    },
    button: {
      primary: 'bg-gradient-to-b from-royal-600 to-royal-800 border-2 border-royal-500/50 hover:from-royal-500 hover:to-royal-700',
      secondary: 'bg-gradient-to-b from-stone-600 to-stone-800 border-2 border-stone-500/50 hover:from-stone-500 hover:to-stone-700',
      accent: 'bg-gradient-to-b from-arcane-500 to-arcane-700 border-2 border-arcane-400/50 hover:from-arcane-400 hover:to-arcane-600',
    },
    input: {
      className: 'bg-stone-900/80 border-2 border-stone-600/50 focus:border-arcane-500/50 focus:ring-arcane-500/20',
    },
    scrollbar: {
      track: '#292524',
      thumb: 'linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)',
    },
  },
};
