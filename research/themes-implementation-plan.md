# Storm the Keep - Themes Implementation Plan

## Overview

This document outlines the design and implementation strategy for a comprehensive theming system in Storm the Keep (STK). The theme system will allow the entire application to be reskinned with different visual styles, art assets, and agent naming conventions while maintaining the core gameplay and mechanics.

---

## Executive Summary

**Current State:**
- STK currently uses a single "Arcane RPG" theme with pixelated medieval aesthetics
- Blue hues (arcane colors) dominate the color palette
- Fixed agent names: Lorekeeper, Blacksmith, Bored Guy, Protégé, Wizard
- Medieval-style fonts and fantasy UI components

**Proposed Enhancement:**
- Multi-theme system supporting 4+ distinct visual themes
- Theme-specific color palettes, fonts, art assets, and agent names
- Configuration at repository level (`.stk-config/config.json`)
- User-level overrides for personal customization
- Hot-swappable themes without code changes

**Target Themes:**
1. **Arcane RPG** (default) - Current medieval fantasy theme
2. **Cyberpunk / Synthwave** - Retro-futuristic with neon colors
3. **Halo** - Military sci-fi inspired by the Halo universe
4. **Final Fantasy** - Anime-styled JRPG aesthetic

---

## 1. Theme Architecture

### 1.1 Theme Definition Structure

Each theme is defined by a comprehensive configuration object:

```typescript
interface Theme {
  id: string;                          // Unique identifier (e.g., 'arcane-rpg')
  name: string;                        // Display name (e.g., 'Arcane RPG')
  description: string;                 // Theme description
  
  // Visual styling
  colors: ThemeColors;                 // Color palette
  fonts: ThemeFonts;                   // Font families
  effects: ThemeEffects;               // Visual effects (shadows, glows, etc.)
  
  // Assets
  assets: ThemeAssets;                 // Image paths and resources
  
  // Agent customization
  agents: ThemeAgents;                 // Agent names and portraits
  
  // UI configuration
  ui: ThemeUI;                         // Component-specific overrides
}

interface ThemeColors {
  // Base colors
  primary: ColorScale;                 // Main theme color (9 shades)
  secondary: ColorScale;               // Accent color
  background: ColorScale;              // Background colors
  text: ColorScale;                    // Text colors
  
  // Semantic colors
  success: string;
  warning: string;
  error: string;
  info: string;
  
  // Special effects
  glow: string;
  shadow: string;
}

interface ColorScale {
  50: string;   // Lightest
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;  // Base
  600: string;
  700: string;
  800: string;
  900: string;  // Darkest
}

interface ThemeFonts {
  heading: string;                     // Font for h1-h6 and titles
  body: string;                        // Font for body text
  ui: string;                          // Font for UI elements
  monospace: string;                   // Font for code
}

interface ThemeEffects {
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
  animations: {
    [key: string]: string;             // Custom CSS animations
  };
}

interface ThemeAssets {
  // Main assets
  logo: string;                        // App logo/icon
  mainArt: string;                     // Main background art
  
  // Quest-specific art
  questArt: {
    [questId: string]: string;
  };
  
  // Agent portraits
  agents: {
    [agentId: string]: string;
  };
  
  // UI elements
  textures?: {
    background?: string;
    panel?: string;
    button?: string;
  };
  
  // Icons
  icons?: {
    [iconName: string]: string;
  };
}

interface ThemeAgents {
  lorekeeper: ThemeAgent;
  blacksmith: ThemeAgent;
  boredguy: ThemeAgent;
  protege: ThemeAgent;
  wizard: ThemeAgent;
}

interface ThemeAgent {
  name: string;                        // Agent's display name
  title: string;                       // Agent's title/role
  portrait: string;                    // Path to portrait image
  unlockMessage?: string;              // Custom unlock message
}

interface ThemeUI {
  // Component-specific styling overrides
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
```

### 1.2 Theme Storage and Loading

**Theme Location Hierarchy:**

1. **Built-in Themes** (highest priority for defaults)
   - Location: `src/themes/` directory
   - Included with STK installation
   - Cannot be modified by users

2. **Repository Themes** 
   - Location: `.stk-config/themes/` in parent repo
   - Allows repo owners to define custom themes
   - Extends or overrides built-in themes

3. **User Theme Override**
   - Location: Browser localStorage or user config
   - Personal preference per user
   - Overrides repository default

**Loading Strategy:**

```typescript
// Theme loading priority
function loadTheme(themeId: string): Theme {
  // 1. Check user override in localStorage
  const userTheme = localStorage.getItem('stk-user-theme');
  if (userTheme === themeId) {
    return getUserTheme(themeId);
  }
  
  // 2. Check repository themes
  const repoTheme = repoThemes[themeId];
  if (repoTheme) {
    return repoTheme;
  }
  
  // 3. Fall back to built-in theme
  return builtInThemes[themeId] || builtInThemes['arcane-rpg'];
}
```

### 1.3 Configuration Integration

**`.stk-config/config.json` Enhancement:**

```json
{
  "repo": { /* ... */ },
  "agents": { /* ... */ },
  "progression": { /* ... */ },
  "aiIntegration": { /* ... */ },
  
  "theme": {
    "default": "arcane-rpg",
    "allowUserOverride": true,
    "available": ["arcane-rpg", "cyberpunk", "halo", "final-fantasy"]
  }
}
```

**User Preference Storage:**

```typescript
interface UserThemePreference {
  themeId: string;
  customizations?: {
    // Allow users to tweak specific aspects
    primaryColor?: string;
    fontSize?: number;
  };
}
```

---

## 2. Theme Definitions

### 2.1 Arcane RPG (Default)

**Description:** The current medieval fantasy theme with pixelated art and blue arcane aesthetics.

**Color Palette:**
- Primary: Arcane Blue (#3b82f6 - blue-500)
- Secondary: Royal Purple (#7c3aed - purple-600)
- Background: Stone Gray (#292524 - stone-800)
- Text: Parchment (#d4d4d8 - zinc-300)

**Fonts:**
- Heading: 'MedievalSharp', cursive
- Body: 'Crimson Text', Georgia, serif
- UI: 'Crimson Text', Georgia, serif
- Monospace: 'Courier New', monospace

**Agents:**
- Lorekeeper: "The Lorekeeper" - Keeper of Ancient Knowledge
- Blacksmith: "The Blacksmith" - Forger of Pull Requests
- Boredguy: "The Bored Guy" - Master of Tedious Arts
- Protege: "The Protégé" - Eager Apprentice
- Wizard: "The Wizard" - Architect of Realms

**Visual Style:**
- Fantasy panels with stone textures
- Glowing arcane effects
- Medieval-inspired UI elements
- Parchment-style backgrounds

### 2.2 Cyberpunk / Synthwave

**Description:** Retro-futuristic theme with neon colors, dark backgrounds, and 80s-inspired aesthetics.

**Color Palette:**
- Primary: Neon Pink/Magenta (#ff0080)
- Secondary: Electric Cyan (#00ffff)
- Background: Deep Purple/Black (#0a0a1f to #1a0a2e)
- Text: Bright White with Neon Glow (#ffffff)
- Accent: Neon Yellow (#ffff00)
- Additional: Neon Green (#00ff41)

**Fonts:**
- Heading: 'Orbitron', 'Rajdhani', sans-serif (bold, geometric)
- Body: 'Roboto', 'Inter', sans-serif
- UI: 'Rajdhani', sans-serif
- Monospace: 'Fira Code', 'Source Code Pro', monospace

**Agents:**
- Lorekeeper → "The Archivist" - Database Guardian
  - Title: "Keeper of Digital Records"
  - Portrait: Holographic figure with data streams
  
- Blacksmith → "The Compiler" - Code Builder
  - Title: "Master of Assembly"
  - Portrait: Cyborg with mechanical arms
  
- Boredguy → "The Script Kiddie" - Automation Expert
  - Title: "Lord of Macros"
  - Portrait: Hacker with multiple screens
  
- Protege → "The Netrunner" - Quick Learner
  - Title: "Rising Star of the Grid"
  - Portrait: Young hacker with VR goggles
  
- Wizard → "The Architect" - System Designer
  - Title: "Matrix Architect"
  - Portrait: Enigmatic figure controlling virtual space

**Visual Style:**
- Dark backgrounds with grid patterns
- Neon glows and scanlines
- Glitch effects on hover
- Wireframe/grid aesthetics
- CRT screen simulation effects

**Asset Requirements:**
- Neon-lit cityscape for main art
- Cyberpunk locations for quest art (rooftops, data centers, underground markets)
- Holographic/digital agent portraits
- Grid textures and scanline overlays

### 2.3 Halo

**Description:** Military sci-fi theme inspired by the Halo universe with UNSC aesthetics.

**Color Palette:**
- Primary: UNSC Green (#4a7c59 - military green)
- Secondary: Covenant Purple (#8b5cf6) or Cortana Blue (#0096ff)
- Background: Military Gray (#2d3748 - dark slate)
- Text: HUD Green (#00ff41) or Clean White (#e2e8f0)
- Accent: Warning Orange (#ff6600)
- Additional: Shield Blue (#00a8ff)

**Fonts:**
- Heading: 'Conduit', 'Bank Gothic', 'Eurostile', sans-serif (bold, military)
- Body: 'Arial', 'Helvetica Neue', sans-serif
- UI: 'Consolas', 'Courier New', monospace (for HUD feel)
- Monospace: 'Consolas', monospace

**Agents:**
- Lorekeeper → "343 Guilty Spark" - Monitor AI
  - Title: "Oracle of Installation 04"
  - Portrait: Hovering AI monitor orb
  
- Blacksmith → "The Armorer" - Equipment Specialist
  - Title: "UNSC Requisitions Officer"
  - Portrait: Marine or ODST in armor
  
- Boredguy → "The Maintenance Chief" - Tech Support
  - Title: "Engineering Corps"
  - Portrait: Naval maintenance technician
  
- Protege → "The Spartan Recruit" - Trainee
  - Title: "Spartan-IV Candidate"
  - Portrait: Spartan in training armor
  
- Wizard → "The Arbiter" - Strategic Leader
  - Title: "Covenant Commander" or "Fleet Master"
  - Portrait: Elite in ceremonial armor

**Alternative Character Names:**
- Cortana (AI companion)
- Master Chief John-117
- Sergeant Johnson
- Captain Keyes
- Noble Six

**Visual Style:**
- Military HUD interface elements
- Hexagonal panels and angular designs
- Metallic textures
- Holographic effects
- UNSC or Covenant motifs

**Asset Requirements:**
- Halo ring or UNSC ship for main art
- Military installations for quest art
- Character portraits from Halo universe
- HUD overlay elements
- Military-style textures and patterns

### 2.4 Final Fantasy

**Description:** Anime-styled JRPG aesthetic with fantasy elements and vibrant colors.

**Color Palette:**
- Primary: Crystal Blue (#4fc3f7 - bright cyan)
- Secondary: Mog Pink (#ff6f91) or Chocobo Yellow (#ffd700)
- Background: Fantasy Purple/Blue gradient (#1e1e3f to #2d1b4e)
- Text: Clean White (#ffffff) with subtle glow
- Accent: Magic Gold (#ffd700)
- Additional: Materia Green (#4ade80), Summon Red (#ef4444)

**Fonts:**
- Heading: 'Cinzel', 'Philosopher', serif (elegant fantasy)
- Body: 'Noto Sans', 'Open Sans', sans-serif
- UI: 'Exo 2', 'Titillium Web', sans-serif (anime-game style)
- Monospace: 'Inconsolata', monospace

**Agents:**
- Lorekeeper → "Cid" - Wise Mechanic/Scholar
  - Title: "Master Technician & Sage"
  - Portrait: Elderly mechanic with goggles
  
- Blacksmith → "Godbert" - Master Craftsman
  - Title: "Goldsmith Extraordinaire"
  - Portrait: Muscular smith in apron
  
- Boredguy → "Biggs" - Reliable Support
  - Title: "Engineering Partner"
  - Portrait: Friendly engineer companion
  
- Protege → "Wedge" - Eager Helper
  - Title: "Junior Engineer"
  - Portrait: Enthusiastic young assistant
  
- Wizard → "Y'shtola" or "Matoya" - Arcane Expert
  - Title: "Archon of Magic"
  - Portrait: Elegant mage with staff

**Alternative Character Names:**
- Cloud Strife
- Aerith Gainsborough
- Tifa Lockhart
- Sephiroth
- Vivi
- Lightning
- Noctis

**Visual Style:**
- Anime-inspired character art
- Crystal and magic effects
- Ornate borders and decorations
- Menu systems inspired by FF games
- Particle effects and sparkles

**Asset Requirements:**
- Fantasy landscape with crystals for main art
- Varied fantasy locations for quest art (temples, airships, cities)
- Anime-style character portraits
- Crystal/materia UI elements
- Fantasy ornamental borders

---

## 3. Implementation Strategy

### 3.1 Phase 1: Theme System Foundation

**Goals:**
- Create theme infrastructure
- Support theme switching
- Implement Arcane RPG as first official theme

**Tasks:**

1. **Create Theme System Core**
   - [ ] Define TypeScript interfaces (`src/types/theme.ts`)
   - [ ] Create theme context provider (`src/contexts/ThemeContext.tsx`)
   - [ ] Build theme hook (`src/hooks/useTheme.ts`)
   - [ ] Create theme registry (`src/themes/index.ts`)

2. **Implement Theme Storage**
   - [ ] Add theme field to `StormTheKeepConfig` interface
   - [ ] Update config loader to read theme settings
   - [ ] Implement localStorage for user overrides
   - [ ] Create theme preference UI component

3. **Convert Current Styles to Theme System**
   - [ ] Extract all hardcoded colors to theme variables
   - [ ] Convert Tailwind config to use theme tokens
   - [ ] Update `index.css` to be theme-aware
   - [ ] Create CSS custom properties bridge for dynamic theming

4. **Update Components**
   - [ ] Wrap app with ThemeProvider
   - [ ] Update all components to use theme context
   - [ ] Replace hardcoded classNames with theme-aware alternatives
   - [ ] Test theme switching in development

5. **Codify Arcane RPG Theme**
   - [ ] Create complete Arcane RPG theme definition
   - [ ] Document all current colors, fonts, and assets
   - [ ] Ensure no visual changes from current implementation

### 3.2 Phase 2: Additional Themes

**Goals:**
- Implement Cyberpunk theme
- Test multi-theme system

**Tasks:**

1. **Asset Creation**
   - [ ] Commission or create Cyberpunk art assets
   - [ ] Design agent portraits for Cyberpunk theme
   - [ ] Create quest art for various locations
   - [ ] Design UI textures and effects

2. **Cyberpunk Theme Implementation**
   - [ ] Define Cyberpunk theme configuration
   - [ ] Import and configure fonts
   - [ ] Implement neon glow effects
   - [ ] Add scanline and glitch animations
   - [ ] Create theme-specific components if needed

3. **Theme Switcher UI**
   - [ ] Create theme selection screen
   - [ ] Add theme preview functionality
   - [ ] Implement smooth theme transitions
   - [ ] Add theme switcher to settings

### 3.3 Phase 3: Halo & Final Fantasy Themes

**Goals:**
- Complete initial theme collection
- Refine theme system based on learnings

**Tasks:**

1. **Halo Theme**
   - [ ] Create Halo theme assets
   - [ ] Define Halo theme configuration
   - [ ] Implement HUD-style UI elements
   - [ ] Add military aesthetic components

2. **Final Fantasy Theme**
   - [ ] Create Final Fantasy theme assets
   - [ ] Define Final Fantasy theme configuration
   - [ ] Implement anime-style UI elements
   - [ ] Add crystal/magic effects

3. **Polish and Optimization**
   - [ ] Optimize asset loading (lazy load theme assets)
   - [ ] Implement theme preloading
   - [ ] Add transition animations between themes
   - [ ] Performance testing across all themes

### 3.4 Phase 4: Documentation & Extensibility

**Goals:**
- Enable community theme creation
- Document theme system

**Tasks:**

1. **Documentation**
   - [ ] Create theme developer guide
   - [ ] Document theme API and interfaces
   - [ ] Provide theme creation templates
   - [ ] Add example custom theme

2. **Tooling**
   - [ ] Create theme validator script
   - [ ] Build theme preview tool
   - [ ] Add theme testing utilities
   - [ ] Create theme scaffolding CLI

3. **Community Features**
   - [ ] Enable theme sharing/importing
   - [ ] Create theme gallery/marketplace
   - [ ] Add theme rating system
   - [ ] Support theme packages

---

## 4. Technical Implementation Details

### 4.1 Theme Context Implementation

```typescript
// src/contexts/ThemeContext.tsx
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Theme, ThemeConfig } from '@/types/theme';
import { builtInThemes } from '@/themes';

interface ThemeContextValue {
  currentTheme: Theme;
  availableThemes: Theme[];
  setTheme: (themeId: string) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ 
  children, 
  defaultThemeId = 'arcane-rpg',
  allowUserOverride = true 
}: { 
  children: ReactNode; 
  defaultThemeId?: string;
  allowUserOverride?: boolean;
}) {
  const [currentThemeId, setCurrentThemeId] = useState<string>(() => {
    // Check user override first
    if (allowUserOverride) {
      const userTheme = localStorage.getItem('stk-user-theme');
      if (userTheme) return userTheme;
    }
    return defaultThemeId;
  });

  const currentTheme = builtInThemes[currentThemeId] || builtInThemes['arcane-rpg'];
  const availableThemes = Object.values(builtInThemes);

  const setTheme = (themeId: string) => {
    setCurrentThemeId(themeId);
    if (allowUserOverride) {
      localStorage.setItem('stk-user-theme', themeId);
    }
    // Apply theme to DOM
    applyThemeToDOM(builtInThemes[themeId]);
  };

  const resetTheme = () => {
    setCurrentThemeId(defaultThemeId);
    localStorage.removeItem('stk-user-theme');
    applyThemeToDOM(builtInThemes[defaultThemeId]);
  };

  useEffect(() => {
    applyThemeToDOM(currentTheme);
  }, [currentTheme]);

  return (
    <ThemeContext.Provider value={{ currentTheme, availableThemes, setTheme, resetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

function applyThemeToDOM(theme: Theme) {
  const root = document.documentElement;
  
  // Apply CSS custom properties
  Object.entries(theme.colors.primary).forEach(([shade, color]) => {
    root.style.setProperty(`--color-primary-${shade}`, color);
  });
  
  Object.entries(theme.colors.secondary).forEach(([shade, color]) => {
    root.style.setProperty(`--color-secondary-${shade}`, color);
  });
  
  // Apply fonts
  root.style.setProperty('--font-heading', theme.fonts.heading);
  root.style.setProperty('--font-body', theme.fonts.body);
  
  // Apply other theme properties...
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
```

### 4.2 Tailwind Configuration Updates

```javascript
// tailwind.config.js
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Use CSS custom properties for dynamic theming
        primary: {
          50: 'var(--color-primary-50)',
          100: 'var(--color-primary-100)',
          200: 'var(--color-primary-200)',
          300: 'var(--color-primary-300)',
          400: 'var(--color-primary-400)',
          500: 'var(--color-primary-500)',
          600: 'var(--color-primary-600)',
          700: 'var(--color-primary-700)',
          800: 'var(--color-primary-800)',
          900: 'var(--color-primary-900)',
        },
        secondary: {
          50: 'var(--color-secondary-50)',
          100: 'var(--color-secondary-100)',
          200: 'var(--color-secondary-200)',
          300: 'var(--color-secondary-300)',
          400: 'var(--color-secondary-400)',
          500: 'var(--color-secondary-500)',
          600: 'var(--color-secondary-600)',
          700: 'var(--color-secondary-700)',
          800: 'var(--color-secondary-800)',
          900: 'var(--color-secondary-900)',
        },
        // Keep named colors for backward compatibility
        // but map them to theme variables
        arcane: 'var(--color-primary-500)',
        royal: 'var(--color-secondary-600)',
        // ...
      },
      fontFamily: {
        heading: 'var(--font-heading)',
        body: 'var(--font-body)',
        ui: 'var(--font-ui)',
        mono: 'var(--font-monospace)',
      },
    },
  },
  plugins: [],
};
```

### 4.3 CSS Custom Properties Setup

```css
/* src/index.css */

/* Theme variables set by ThemeProvider via JavaScript */
:root {
  /* Primary colors - injected by theme */
  --color-primary-50: #eef5ff;
  --color-primary-100: #d9e8ff;
  /* ... more shades ... */
  --color-primary-900: #1e3a8a;
  
  /* Secondary colors - injected by theme */
  --color-secondary-50: #f5f3ff;
  /* ... */
  
  /* Fonts - injected by theme */
  --font-heading: 'MedievalSharp', cursive;
  --font-body: 'Crimson Text', Georgia, serif;
  --font-ui: 'Crimson Text', Georgia, serif;
  --font-monospace: 'Courier New', monospace;
  
  /* Effects - injected by theme */
  --shadow-glow: 0 0 20px rgba(59, 130, 246, 0.4);
  --shadow-inner-glow: inset 0 0 20px rgba(59, 130, 246, 0.3);
}

body {
  font-family: var(--font-body);
  background: linear-gradient(135deg, 
    var(--color-background-900) 0%, 
    var(--color-background-800) 50%, 
    var(--color-background-900) 100%
  );
}

h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-heading);
}
```

### 4.4 Agent Name Resolution

```typescript
// src/utils/agentHelpers.ts
import { useTheme } from '@/contexts/ThemeContext';
import { useConfigStore } from '@/stores/configStore';
import type { AgentId } from '@/types/agent';

export function useAgentName(agentId: AgentId): string {
  const { currentTheme } = useTheme();
  const { getAgent } = useConfigStore();
  
  // Priority: 
  // 1. Theme-specific agent name
  // 2. Config override
  // 3. Default agent name
  
  const themeAgent = currentTheme.agents[agentId];
  if (themeAgent?.name) {
    return themeAgent.name;
  }
  
  const configAgent = getAgent(agentId);
  return configAgent.name;
}

export function useAgentPortrait(agentId: AgentId): string {
  const { currentTheme } = useTheme();
  const { getAgent } = useConfigStore();
  
  // Priority:
  // 1. Theme-specific portrait
  // 2. Config override
  // 3. Default portrait
  
  const themeAgent = currentTheme.agents[agentId];
  if (themeAgent?.portrait) {
    return themeAgent.portrait;
  }
  
  const configAgent = getAgent(agentId);
  return configAgent.portrait;
}
```

### 4.5 Asset Management

```typescript
// src/utils/assetLoader.ts

interface AssetManifest {
  images: string[];
  fonts: string[];
}

class ThemeAssetLoader {
  private loadedThemes = new Set<string>();
  
  async preloadTheme(themeId: string, theme: Theme): Promise<void> {
    if (this.loadedThemes.has(themeId)) {
      return;
    }
    
    // Preload images
    const imagePromises = Object.values(theme.assets.agents)
      .concat([theme.assets.mainArt])
      .concat(Object.values(theme.assets.questArt))
      .map(src => this.loadImage(src));
    
    // Preload fonts
    const fontPromises = [
      theme.fonts.heading,
      theme.fonts.body,
      theme.fonts.ui,
    ].map(font => this.loadFont(font));
    
    await Promise.all([...imagePromises, ...fontPromises]);
    this.loadedThemes.add(themeId);
  }
  
  private loadImage(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = src;
    });
  }
  
  private async loadFont(fontFamily: string): Promise<void> {
    if (document.fonts) {
      await document.fonts.load(`1em ${fontFamily}`);
    }
  }
}

export const assetLoader = new ThemeAssetLoader();
```

---

## 5. User Experience

### 5.1 Theme Selection Flow

**For New Users:**
1. On first launch, show theme selection screen
2. Display theme previews with screenshots
3. Allow selection of initial theme
4. Save preference to localStorage
5. Load selected theme

**For Existing Users:**
1. Access theme switcher via Settings menu
2. Preview themes before applying
3. Apply theme with smooth transition
4. Save preference automatically

### 5.2 Theme Switcher UI

```typescript
// Mockup of ThemeSelector component
function ThemeSelector() {
  const { currentTheme, availableThemes, setTheme } = useTheme();
  
  return (
    <div className="theme-selector">
      <h2>Choose Your Adventure</h2>
      <div className="theme-grid">
        {availableThemes.map(theme => (
          <ThemeCard
            key={theme.id}
            theme={theme}
            active={currentTheme.id === theme.id}
            onClick={() => setTheme(theme.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ThemeCard({ theme, active, onClick }) {
  return (
    <div 
      className={`theme-card ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      <img src={theme.assets.mainArt} alt={theme.name} />
      <h3>{theme.name}</h3>
      <p>{theme.description}</p>
      <div className="theme-preview-colors">
        {/* Show primary colors */}
      </div>
    </div>
  );
}
```

### 5.3 Theme Transitions

```css
/* Smooth theme transitions */
body {
  transition: background 0.5s ease-in-out,
              color 0.3s ease-in-out;
}

.fantasy-panel {
  transition: background 0.5s ease-in-out,
              border-color 0.3s ease-in-out,
              box-shadow 0.3s ease-in-out;
}

/* Fade effect during theme change */
@keyframes theme-transition {
  0% { opacity: 1; }
  50% { opacity: 0.7; }
  100% { opacity: 1; }
}

.theme-transitioning {
  animation: theme-transition 0.5s ease-in-out;
}
```

---

## 6. Configuration Examples

### 6.1 Repository Configuration

```json
// .stk-config/config.json
{
  "repo": {
    "name": "My Awesome Project",
    "description": "A great project",
    "welcomeMessage": "Welcome!",
    "techStack": ["TypeScript", "React"]
  },
  "theme": {
    "default": "cyberpunk",
    "allowUserOverride": true,
    "available": ["arcane-rpg", "cyberpunk", "halo"]
  }
}
```

### 6.2 Custom Theme Definition

```json
// .stk-config/themes/custom-theme.json
{
  "id": "custom-space",
  "name": "Space Odyssey",
  "description": "A custom space-themed adventure",
  "colors": {
    "primary": {
      "500": "#4169e1",
      "600": "#3457c5"
    },
    "secondary": {
      "500": "#ffd700",
      "600": "#e6c200"
    }
  },
  "fonts": {
    "heading": "'Orbitron', sans-serif",
    "body": "'Roboto', sans-serif"
  },
  "assets": {
    "mainArt": "/custom-assets/space-station.png",
    "agents": {
      "lorekeeper": "/custom-assets/agents/ai-core.png",
      "blacksmith": "/custom-assets/agents/engineer.png"
    }
  },
  "agents": {
    "lorekeeper": {
      "name": "HAL 9000",
      "title": "Ship AI"
    },
    "blacksmith": {
      "name": "Chief Engineer",
      "title": "Technical Officer"
    }
  }
}
```

---

## 7. Asset Creation Guidelines

### 7.1 Art Asset Specifications

**Main Art:**
- Dimensions: 1920x1080 pixels (16:9 aspect ratio)
- Format: PNG with transparency or JPG
- File size: < 2MB (optimized)
- Style: Matches theme aesthetic
- Content: Wide landscape or environment shot

**Agent Portraits:**
- Dimensions: 512x512 pixels (square)
- Format: PNG with transparency preferred
- File size: < 500KB each
- Style: Character headshot or bust
- Background: Transparent or theme-appropriate

**Quest Art:**
- Dimensions: 1920x1080 pixels (16:9 aspect ratio)
- Format: PNG or JPG
- File size: < 2MB each
- Variety: 6-10 different locations per theme
- Style: Environmental scenes matching theme

**UI Textures (optional):**
- Various sizes depending on use
- Format: PNG with transparency
- Tileable when appropriate
- Subtle enough not to distract from content

### 7.2 Art Style Guidelines

**Arcane RPG:**
- Pixelated/pixel art style (optional)
- Medieval fantasy environments
- Muted colors with blue accents
- Stone, wood, and ancient materials
- Magic effects and runes

**Cyberpunk:**
- Neon-lit urban environments
- High contrast (dark + bright)
- Geometric shapes and grids
- Holographic effects
- Rain, reflections, darkness

**Halo:**
- Clean, angular sci-fi
- Military hardware and facilities
- Alien architecture for variety
- Metallic and technological
- Space environments

**Final Fantasy:**
- Anime-influenced character design
- Fantasy environments with magic
- Vibrant, saturated colors
- Crystals and ornate details
- Mix of technology and magic

### 7.3 Naming Conventions

**File Structure:**
```
.stk-config/themes/
├── theme-id/
│   ├── theme.json           # Theme configuration
│   ├── assets/
│   │   ├── main-art.png
│   │   ├── agents/
│   │   │   ├── lorekeeper.png
│   │   │   ├── blacksmith.png
│   │   │   ├── boredguy.png
│   │   │   ├── protege.png
│   │   │   └── wizard.png
│   │   ├── quests/
│   │   │   ├── location-1.png
│   │   │   ├── location-2.png
│   │   │   └── ...
│   │   └── ui/
│   │       ├── texture-bg.png
│   │       └── icons/
│   └── fonts/              # Optional custom fonts
```

---

## 8. Testing Strategy

### 8.1 Visual Regression Testing

- Screenshot comparison for each theme
- Test all major screens (home, agent, quest, settings)
- Verify color contrast ratios (accessibility)
- Test theme transitions
- Validate asset loading

### 8.2 Functional Testing

- Theme switching works correctly
- User preferences persist
- Repository theme overrides work
- Agent names update appropriately
- Assets load correctly
- Performance acceptable (< 1s theme switch)

### 8.3 Accessibility Testing

- Color contrast meets WCAG AA standards
- Text remains readable in all themes
- Focus indicators visible
- High contrast mode compatible
- Screen reader compatibility maintained

---

## 9. Performance Considerations

### 9.1 Asset Loading Strategy

**Initial Load:**
- Load only default theme assets
- Preload font files
- Use image placeholders

**Lazy Loading:**
- Load theme assets on demand when switching
- Cache loaded theme assets
- Implement progressive image loading

**Optimization:**
- Compress images (WebP format with fallbacks)
- Use CDN for heavy assets
- Implement service worker caching
- Lazy load non-critical fonts

### 9.2 Bundle Size Impact

**Strategies to minimize impact:**
- Code splitting by theme
- Dynamic imports for theme modules
- Tree shaking unused themes
- Separate chunks for large assets

**Target Metrics:**
- Initial bundle: < 500KB increase
- Theme assets: < 5MB per theme
- Theme switch time: < 1 second

---

## 10. Migration Path

### 10.1 Backward Compatibility

**Ensure existing installations continue working:**

1. Default theme is Arcane RPG (current look)
2. No config changes required for existing repos
3. All current components work without modification
4. Gradual adoption of theme system

### 10.2 Migration Steps for Users

**For Existing STK Installations:**

1. **No Action Required**
   - Default theme matches current appearance
   - Everything works as before

2. **Optional: Enable New Themes**
   - Update `config.json` to specify available themes
   - Add theme assets to `.stk-config/themes/`
   - Users can select from available themes

3. **Optional: Customize Themes**
   - Create custom theme configurations
   - Override agent names and portraits
   - Add custom art assets

---

## 11. Future Enhancements

### 11.1 Advanced Features

**Theme Marketplace:**
- Community-created themes
- Theme sharing and discovery
- Rating and review system
- One-click theme installation

**Theme Builder:**
- Visual theme editor
- Live preview while editing
- Export/import theme packages
- Color palette generator

**Dynamic Themes:**
- Time-based themes (day/night)
- Seasonal themes
- Event-based themes
- Progressive unlock themes (based on quests)

**Theme Variations:**
- Light/dark mode per theme
- Accessibility variants
- Colorblind-friendly palettes
- High contrast modes

### 11.2 Technical Improvements

**Performance:**
- Predictive theme preloading
- Smarter asset caching
- Virtualized theme previews
- WebGL-accelerated transitions

**Developer Experience:**
- Theme development CLI
- Hot module replacement for themes
- Theme validation and linting
- Automated screenshot generation

---

## 12. Open Questions and Considerations

### 12.1 Questions to Address

1. **Licensing:**
   - Can we use character names from Halo/Final Fantasy?
   - Need permission or generic alternatives?
   - Art asset licensing requirements

2. **Asset Creation:**
   - In-house creation vs commission artists?
   - AI-generated art acceptable?
   - Budget and timeline for art assets

3. **User Experience:**
   - Should theme be selectable before first quest?
   - Allow theme switching mid-quest?
   - Reset progress when changing themes?

4. **Technical:**
   - Support CSS-in-JS libraries?
   - Server-side rendering considerations?
   - Mobile responsive theme adaptations

### 12.2 Risks and Mitigation

**Risk: Licensing Issues**
- Mitigation: Use generic names, get legal approval, or create original characters

**Risk: Asset Size**
- Mitigation: Lazy loading, compression, optional theme downloads

**Risk: Complexity**
- Mitigation: Phased rollout, extensive testing, good documentation

**Risk: Performance**
- Mitigation: Profiling, optimization, lazy loading, caching

**Risk: User Confusion**
- Mitigation: Clear UI, good defaults, preview functionality, documentation

---

## 13. Success Metrics

**Adoption:**
- % of users changing from default theme
- Number of theme switches per user
- Most popular themes

**Performance:**
- Theme load time
- Theme switch time
- Bundle size impact

**Quality:**
- Accessibility scores
- Visual regression test pass rate
- User feedback ratings

**Engagement:**
- Time spent in theme selector
- Quest completion rate by theme
- User retention by theme

---

## 14. Conclusion

The proposed theming system will significantly enhance Storm the Keep by:

1. **Increasing Appeal**: Multiple themes attract diverse user preferences
2. **Improving Engagement**: Fresh visuals maintain interest
3. **Enabling Customization**: Users can personalize their experience
4. **Supporting Community**: Custom themes foster community creativity
5. **Future-Proofing**: Extensible architecture supports unlimited themes

**Recommended Next Steps:**

1. **Phase 1 Foundation** (4-6 weeks)
   - Implement theme system core
   - Convert current styles to Arcane RPG theme
   - Create theme switcher UI

2. **Phase 2 Cyberpunk** (3-4 weeks)
   - Commission/create Cyberpunk assets
   - Implement second theme
   - Validate system with multiple themes

3. **Phase 3 Halo & Final Fantasy** (4-6 weeks per theme)
   - Create remaining theme assets
   - Implement themes
   - Polish and optimize

4. **Phase 4 Documentation** (2-3 weeks)
   - Write comprehensive guides
   - Create developer documentation
   - Enable community themes

**Total Estimated Timeline:** 16-22 weeks for complete implementation

This plan provides a robust foundation for theming while maintaining backward compatibility and setting the stage for future community-driven theme development.
