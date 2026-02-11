import type { Theme } from '@/types/theme';

/**
 * Halo Theme
 * Military sci-fi inspired by the Halo universe with UNSC aesthetics.
 */
export const haloTheme: Theme = {
  id: 'halo',
  name: 'Halo',
  description: 'Military sci-fi theme inspired by the Halo universe with UNSC aesthetics, HUD elements, and Spartan vibes.',

  colors: {
    primary: {
      50: '#e8f5ed',
      100: '#c6e6d0',
      200: '#a0d4b0',
      300: '#7ac290',
      400: '#5fb378',
      500: '#4a7c59',
      600: '#3e6a4c',
      700: '#325640',
      800: '#264233',
      900: '#1a2e26',
    },
    secondary: {
      50: '#e6f4ff',
      100: '#b8e0ff',
      200: '#8accff',
      300: '#5cb8ff',
      400: '#2ea4ff',
      500: '#0096ff',
      600: '#0078cc',
      700: '#005a99',
      800: '#003d66',
      900: '#001f33',
    },
    background: {
      50: '#4a5568',
      100: '#3d4758',
      200: '#353f4f',
      300: '#2d3748',
      400: '#262f3f',
      500: '#1e2735',
      600: '#1a2230',
      700: '#151c28',
      800: '#111720',
      900: '#0c1118',
    },
    text: {
      50: '#ffffff',
      100: '#f0f4f8',
      200: '#e2e8f0',
      300: '#cbd5e1',
      400: '#94a3b8',
      500: '#64748b',
      600: '#475569',
      700: '#334155',
      800: '#1e293b',
      900: '#0f172a',
    },
    success: '#00ff41',
    warning: '#ff6600',
    error: '#ff3333',
    info: '#0096ff',
    glow: 'rgba(74, 124, 89, 0.4)',
    shadow: 'rgba(0, 150, 255, 0.3)',
  },

  fonts: {
    heading: "'Eurostile', 'Bank Gothic', 'Orbitron', sans-serif",
    body: "'Arial', 'Helvetica Neue', sans-serif",
    ui: "'Consolas', 'Courier New', monospace",
    monospace: "'Consolas', monospace",
  },

  effects: {
    boxShadow: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.4), 0 0 4px rgba(0, 150, 255, 0.1)',
      md: '0 4px 6px rgba(0, 0, 0, 0.4), 0 0 8px rgba(0, 150, 255, 0.15)',
      lg: '0 10px 15px rgba(0, 0, 0, 0.4), 0 0 15px rgba(0, 150, 255, 0.2)',
      glow: '0 0 20px rgba(74, 124, 89, 0.4), 0 0 40px rgba(0, 150, 255, 0.2)',
      innerGlow: 'inset 0 0 20px rgba(74, 124, 89, 0.2), inset 0 0 40px rgba(0, 150, 255, 0.1)',
    },
    textShadow: {
      default: '0 1px 2px rgba(0, 0, 0, 0.5)',
      glow: '0 0 8px rgba(0, 255, 65, 0.6), 0 0 16px rgba(0, 150, 255, 0.3)',
    },
    borderRadius: {
      sm: '0.125rem',
      md: '0.25rem',
      lg: '0.375rem',
    },
    animations: {
      hudScan: 'hud-scan 4s linear infinite',
      shieldPulse: 'shield-pulse 3s ease-in-out infinite',
    },
  },

  assets: {
    logo: '/favicon.svg',
    mainArt: '/assets/themes/halo/chiefOnPlanet.png',
    questArt: {
      'quest-art-1': '/assets/themes/halo/shipSpace.png',
      'quest-art-2': '/assets/themes/halo/insideShip.png',
      'quest-art-3': '/assets/themes/halo/haloArt2.png',
      'quest-art-4': '/assets/themes/halo/haloArt3.png',
    },
    agents: {
      lorekeeper: '/assets/themes/halo/agents/343guiltySpark.png',
      blacksmith: '/assets/themes/halo/agents/sgtJohnson.png',
      boredguy: '/assets/themes/halo/agents/arbiter.png',
      protege: '/assets/themes/halo/agents/cortana.png',
      wizard: '/assets/themes/halo/agents/lasky.png',
    },
  },

  agents: {
    lorekeeper: {
      name: '343 Guilty Spark',
      title: 'Oracle of Installation 04',
      portrait: '/assets/themes/halo/agents/343guiltySpark.png',
      unlockMessage: 'A glowing blue orb descends, humming with ancient data. "Greetings! I am 343 Guilty Spark — monitor of this installation. Shall we review the protocols?"',
    },
    blacksmith: {
      name: 'Sgt Johnson',
      title: 'UNSC Sergeant Major',
      portrait: '/assets/themes/halo/agents/sgtJohnson.png',
      unlockMessage: 'Sgt Johnson steps forward, cigar clenched tight. "Listen up, Spartan. I don\'t care if it\'s God\'s own anti-son-of-a-gun — your code ships when I say it ships."',
    },
    boredguy: {
      name: 'Arbiter',
      title: 'Swords of Sanghelios',
      portrait: '/assets/themes/halo/agents/arbiter.png',
      unlockMessage: 'The Arbiter activates his energy sword, casting a pale blue glow. "Were it so easy... but these repetitive tasks suit my patience. I shall handle them."',
    },
    protege: {
      name: 'Cortana',
      title: 'UNSC AI Construct',
      portrait: '/assets/themes/halo/agents/cortana.png',
      unlockMessage: 'A holographic figure flickers to life, data cascading around her. "I\'ve been analyzing your patterns, Chief. Let me help — I can handle full feature implementations while you strategize."',
    },
    wizard: {
      name: 'Captain Lasky',
      title: 'Commanding Officer, UNSC Infinity',
      portrait: '/assets/themes/halo/agents/lasky.png',
      unlockMessage: 'Captain Lasky steps onto the bridge, arms crossed. "I\'ve seen what you\'re capable of, Spartan. Time to coordinate the full fireteam — I\'ll handle the architecture."',
    },
  },

  ui: {
    panel: {
      className: 'bg-[#1e2735]/90 border border-[#4a7c59]/40 rounded-sm shadow-lg',
      style: {
        backdropFilter: 'blur(4px)',
      },
    },
    button: {
      primary: 'bg-gradient-to-b from-[#4a7c59] to-[#325640] border border-[#5fb378]/50 hover:from-[#5fb378] hover:to-[#4a7c59]',
      secondary: 'bg-gradient-to-b from-[#2d3748] to-[#1e2735] border border-[#4a7c59]/30 hover:border-[#4a7c59]/60',
      accent: 'bg-gradient-to-b from-[#0096ff] to-[#005a99] border border-[#0096ff]/50 hover:from-[#2ea4ff] hover:to-[#0096ff]',
    },
    input: {
      className: 'bg-[#111720]/80 border border-[#4a7c59]/30 focus:border-[#0096ff]/50 focus:ring-[#0096ff]/20',
    },
    scrollbar: {
      track: '#1e2735',
      thumb: 'linear-gradient(180deg, #4a7c59 0%, #325640 100%)',
    },
  },
};
