import type { Theme } from '@/types/theme';

/**
 * Cyberpunk / Synthwave Theme
 * Retro-futuristic with neon colors, dark backgrounds, and 80s-inspired aesthetics.
 */
export const cyberpunkTheme: Theme = {
  id: 'cyberpunk',
  name: 'Cyberpunk',
  description: 'Retro-futuristic theme with neon colors, dark backgrounds, and 80s-inspired synthwave aesthetics.',

  colors: {
    primary: {
      50: '#fff0f7',
      100: '#ffe0ef',
      200: '#ffc2df',
      300: '#ff8cbf',
      400: '#ff4da0',
      500: '#ff0080',
      600: '#e00070',
      700: '#b80060',
      800: '#900050',
      900: '#700040',
    },
    secondary: {
      50: '#e0ffff',
      100: '#b3ffff',
      200: '#80ffff',
      300: '#4dffff',
      400: '#1affff',
      500: '#00ffff',
      600: '#00cccc',
      700: '#009999',
      800: '#006666',
      900: '#003333',
    },
    background: {
      50: '#1a1040',
      100: '#160e38',
      200: '#130c30',
      300: '#100a28',
      400: '#0d0820',
      500: '#0a0a1f',
      600: '#08081a',
      700: '#060615',
      800: '#040410',
      900: '#02020a',
    },
    text: {
      50: '#ffffff',
      100: '#f0f0ff',
      200: '#e0e0ff',
      300: '#d0d0f0',
      400: '#b0b0d0',
      500: '#8080a0',
      600: '#606080',
      700: '#404060',
      800: '#303050',
      900: '#202040',
    },
    success: '#00ff41',
    warning: '#ffff00',
    error: '#ff3333',
    info: '#00ffff',
    glow: 'rgba(255, 0, 128, 0.5)',
    shadow: 'rgba(0, 255, 255, 0.3)',
  },

  fonts: {
    heading: "'Orbitron', 'Rajdhani', sans-serif",
    body: "'Roboto', 'Inter', sans-serif",
    ui: "'Rajdhani', sans-serif",
    monospace: "'Fira Code', 'Source Code Pro', monospace",
  },

  effects: {
    boxShadow: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.5), 0 0 4px rgba(255, 0, 128, 0.2)',
      md: '0 4px 6px rgba(0, 0, 0, 0.5), 0 0 10px rgba(255, 0, 128, 0.3)',
      lg: '0 10px 15px rgba(0, 0, 0, 0.5), 0 0 20px rgba(255, 0, 128, 0.3)',
      glow: '0 0 20px rgba(255, 0, 128, 0.5), 0 0 40px rgba(0, 255, 255, 0.2)',
      innerGlow: 'inset 0 0 20px rgba(255, 0, 128, 0.3), inset 0 0 40px rgba(0, 255, 255, 0.1)',
    },
    textShadow: {
      default: '0 0 5px rgba(255, 0, 128, 0.5)',
      glow: '0 0 10px rgba(255, 0, 128, 0.8), 0 0 20px rgba(0, 255, 255, 0.4)',
    },
    borderRadius: {
      sm: '0.125rem',
      md: '0.25rem',
      lg: '0.5rem',
    },
    animations: {
      scanline: 'scanline 8s linear infinite',
      glitch: 'glitch 0.3s ease-in-out',
      neonPulse: 'neon-pulse 2s ease-in-out infinite',
    },
  },

  assets: {
    logo: '/favicon.svg',
    mainArt: '/assets/themes/cyberpunk/art1.png',
    questArt: {
      'quest-art-1': '/assets/themes/cyberpunk/art2.png',
      'quest-art-2': '/assets/themes/cyberpunk/art3.png',
      'quest-art-3': '/assets/themes/cyberpunk/art4.png',
      'quest-art-4': '/assets/themes/cyberpunk/art5.png',
      'quest-art-5': '/assets/themes/cyberpunk/art6.png',
    },
    agents: {
      lorekeeper: '/assets/themes/cyberpunk/agents/lorekeeper.png',
      blacksmith: '/assets/themes/cyberpunk/agents/blacksmith.png',
      boredguy: '/assets/themes/cyberpunk/agents/boredguy.png',
      protege: '/assets/themes/cyberpunk/agents/protege.png',
      wizard: '/assets/themes/cyberpunk/agents/wizard.png',
    },
  },

  agents: {
    lorekeeper: {
      name: 'The Archivist',
      title: 'Keeper of Digital Records',
      portrait: '/assets/themes/cyberpunk/agents/lorekeeper.png',
      unlockMessage: 'A holographic figure materializes from the data stream. "Connection established. I am The Archivist — your gateway to the knowledge grid."',
    },
    blacksmith: {
      name: 'The Compiler',
      title: 'Master of Assembly',
      portrait: '/assets/themes/cyberpunk/agents/blacksmith.png',
      unlockMessage: 'Mechanical arms whir to life as The Compiler emerges from the factory floor. "Code ready for compilation? Let\'s build something that runs..."',
    },
    boredguy: {
      name: 'The Script Kiddie',
      title: 'Lord of Macros',
      portrait: '/assets/themes/cyberpunk/agents/boredguy.png',
      unlockMessage: 'Multiple screens flicker on. The Script Kiddie barely looks up. "Yeah yeah, automation? Macros? That\'s literally all I do. Send it over."',
    },
    protege: {
      name: 'The Netrunner',
      title: 'Rising Star of the Grid',
      portrait: '/assets/themes/cyberpunk/agents/protege.png',
      unlockMessage: 'VR goggles flash as The Netrunner jacks in. "Grid looks clean. I\'ve been studying the protocols — ready to run some real ops!"',
    },
    wizard: {
      name: 'The Architect',
      title: 'Matrix Architect',
      portrait: '/assets/themes/cyberpunk/agents/wizard.png',
      unlockMessage: 'The digital landscape reshapes itself. The Archivist\'s avatar transforms, revealing The Architect. "You see the code now, don\'t you? Let me show you how deep the grid goes..."',
    },
  },

  ui: {
    panel: {
      className: 'bg-[#0a0a1f]/90 border border-[#ff0080]/30 rounded shadow-lg',
      style: {
        backdropFilter: 'blur(8px)',
      },
    },
    button: {
      primary: 'bg-gradient-to-b from-[#ff0080] to-[#b80060] border border-[#ff0080]/50 hover:from-[#ff4da0] hover:to-[#ff0080]',
      secondary: 'bg-gradient-to-b from-[#1a1040] to-[#0a0a1f] border border-[#00ffff]/30 hover:border-[#00ffff]/60',
      accent: 'bg-gradient-to-b from-[#00ffff] to-[#009999] border border-[#00ffff]/50 hover:from-[#4dffff] hover:to-[#00ffff] text-black',
    },
    input: {
      className: 'bg-[#0a0a1f]/80 border border-[#ff0080]/30 focus:border-[#00ffff]/50 focus:ring-[#00ffff]/20',
    },
    scrollbar: {
      track: '#0a0a1f',
      thumb: 'linear-gradient(180deg, #ff0080 0%, #b80060 100%)',
    },
  },
};
