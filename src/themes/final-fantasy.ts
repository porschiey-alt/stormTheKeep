import type { Theme } from '@/types/theme';

/**
 * Final Fantasy Theme
 * Anime-styled JRPG aesthetic with fantasy elements and vibrant colors.
 */
export const finalFantasyTheme: Theme = {
  id: 'final-fantasy',
  name: 'Final Fantasy',
  description: 'Anime-styled JRPG theme with crystal aesthetics, vibrant colors, and classic Final Fantasy charm.',

  colors: {
    primary: {
      50: '#e6f7ff',
      100: '#b3eaff',
      200: '#80dcff',
      300: '#66d2ff',
      400: '#4dc8ff',
      500: '#4fc3f7',
      600: '#3aa3d4',
      700: '#2883b1',
      800: '#19648e',
      900: '#0a446b',
    },
    secondary: {
      50: '#fff0f5',
      100: '#ffe0eb',
      200: '#ffc2d8',
      300: '#ffa3c4',
      400: '#ff85b1',
      500: '#ff6f91',
      600: '#e05a7a',
      700: '#c04563',
      800: '#a0304c',
      900: '#801a36',
    },
    background: {
      50: '#3d2a6e',
      100: '#362564',
      200: '#30205a',
      300: '#2a1b50',
      400: '#241646',
      500: '#1e1e3f',
      600: '#191938',
      700: '#141430',
      800: '#0f0f28',
      900: '#0a0a20',
    },
    text: {
      50: '#ffffff',
      100: '#f5f0ff',
      200: '#ebe0ff',
      300: '#e0d0ff',
      400: '#c8b8e8',
      500: '#a090c0',
      600: '#786898',
      700: '#504070',
      800: '#382848',
      900: '#201020',
    },
    success: '#4ade80',
    warning: '#ffd700',
    error: '#ef4444',
    info: '#4fc3f7',
    glow: 'rgba(79, 195, 247, 0.4)',
    shadow: 'rgba(255, 111, 145, 0.3)',
  },

  fonts: {
    heading: "'Cinzel', 'Philosopher', serif",
    body: "'Noto Sans', 'Open Sans', sans-serif",
    ui: "'Exo 2', 'Titillium Web', sans-serif",
    monospace: "'Inconsolata', monospace",
  },

  effects: {
    boxShadow: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.3), 0 0 4px rgba(79, 195, 247, 0.15)',
      md: '0 4px 6px rgba(0, 0, 0, 0.3), 0 0 10px rgba(79, 195, 247, 0.2)',
      lg: '0 10px 15px rgba(0, 0, 0, 0.3), 0 0 20px rgba(79, 195, 247, 0.25)',
      glow: '0 0 20px rgba(79, 195, 247, 0.4), 0 0 40px rgba(255, 111, 145, 0.2)',
      innerGlow: 'inset 0 0 20px rgba(79, 195, 247, 0.2), inset 0 0 40px rgba(255, 215, 0, 0.1)',
    },
    textShadow: {
      default: '0 1px 3px rgba(0, 0, 0, 0.5)',
      glow: '0 0 10px rgba(79, 195, 247, 0.6), 0 0 20px rgba(255, 215, 0, 0.3)',
    },
    borderRadius: {
      sm: '0.375rem',
      md: '0.75rem',
      lg: '1rem',
    },
    animations: {
      crystalShimmer: 'crystal-shimmer 3s ease-in-out infinite',
      sparkle: 'sparkle 2s ease-in-out infinite',
      magicFloat: 'magic-float 4s ease-in-out infinite',
    },
  },

  assets: {
    logo: '/favicon.svg',
    mainArt: '/assets/themes/final-fantasy/mainart.png',
    questArt: {
      'quest-art-1': '/assets/themes/final-fantasy/randomArt1.png',
      'quest-art-2': '/assets/themes/final-fantasy/randomArt2.png',
      'quest-art-3': '/assets/themes/final-fantasy/randomArt3.png',
      'quest-art-4': '/assets/themes/final-fantasy/randomArt5.png',
      'quest-art-5': '/assets/themes/final-fantasy/randomArt6.png',
      'quest-art-6': '/assets/themes/final-fantasy/randomArt7.png',
    },
    agents: {
      lorekeeper: '/assets/themes/final-fantasy/agents/lorekeeper.png',
      blacksmith: '/assets/themes/final-fantasy/agents/blacksmith.png',
      boredguy: '/assets/themes/final-fantasy/agents/boredguy.png',
      protege: '/assets/themes/final-fantasy/agents/protoge.png',
      wizard: '/assets/themes/final-fantasy/agents/wizard.png',
    },
  },

  agents: {
    lorekeeper: {
      name: 'Cid',
      title: 'Master Technician & Sage',
      portrait: '/assets/themes/final-fantasy/agents/lorekeeper.png',
      unlockMessage: 'An elderly figure with well-worn goggles adjusts a curious device. "Name\'s Cid. I\'ve been tinkering with codebases since before you were compiled. Let me share what I know..."',
    },
    blacksmith: {
      name: 'Godbert',
      title: 'Goldsmith Extraordinaire',
      portrait: '/assets/themes/final-fantasy/agents/blacksmith.png',
      unlockMessage: 'A muscular smith slams his hammer with a flash of golden light. "Godbert Manderville, at your service! No code leaves my smithy without proper tempering!"',
    },
    boredguy: {
      name: 'Biggs',
      title: 'Engineering Partner',
      portrait: '/assets/themes/final-fantasy/agents/boredguy.png',
      unlockMessage: 'A friendly engineer waves casually. "Hey, I\'m Biggs. Tedious work? Repetitive tasks? That\'s my jam. Wedge usually handles the exciting stuff..."',
    },
    protege: {
      name: 'Wedge',
      title: 'Junior Engineer',
      portrait: '/assets/themes/final-fantasy/agents/protoge.png',
      unlockMessage: 'An enthusiastic young assistant bounces forward. "Wedge, reporting for adventure! Biggs taught me everything — well, almost everything. Let\'s do this!"',
    },
    wizard: {
      name: 'Matoya',
      title: 'Archon of Magic',
      portrait: '/assets/themes/final-fantasy/agents/wizard.png',
      unlockMessage: 'Crystal light swirls as a figure in elegant robes appears. "Cid told me about you. I am Matoya — the patterns of code are as clear to me as the stars. Together, we shall architect wonders."',
    },
  },

  ui: {
    panel: {
      className: 'bg-[#1e1e3f]/90 border-2 border-[#4fc3f7]/30 rounded-xl shadow-lg',
      style: {
        backdropFilter: 'blur(8px)',
      },
    },
    button: {
      primary: 'bg-gradient-to-b from-[#4fc3f7] to-[#2883b1] border-2 border-[#4fc3f7]/50 hover:from-[#80dcff] hover:to-[#4fc3f7] text-[#0a0a20]',
      secondary: 'bg-gradient-to-b from-[#2a1b50] to-[#1e1e3f] border-2 border-[#ff6f91]/30 hover:border-[#ff6f91]/60',
      accent: 'bg-gradient-to-b from-[#ffd700] to-[#cc9900] border-2 border-[#ffd700]/50 hover:from-[#ffe44d] hover:to-[#ffd700] text-[#0a0a20]',
    },
    input: {
      className: 'bg-[#0a0a20]/80 border-2 border-[#4fc3f7]/20 focus:border-[#ff6f91]/50 focus:ring-[#ff6f91]/20',
    },
    scrollbar: {
      track: '#1e1e3f',
      thumb: 'linear-gradient(180deg, #4fc3f7 0%, #2883b1 100%)',
    },
  },
};
