# Storm the Keep - Architecture Plan

## Overview

**Storm the Keep** is a gamified onboarding experience for new developers joining a repository. It presents learning as a fantasy RPG adventure where players complete quests to unlock AI agent party members, each representing a different aspect of the development workflow.

## Core Concepts

### The Metaphor
- **Player**: The new developer/programmer learning the repo
- **Party Members**: AI Agents that assist with different development tasks
- **Quests**: Learning objectives that teach repo-specific skills
- **Levels**: Progression stages tied to unlocking party members
- **RPI (Research, Plan, Implement)**: The core methodology taught throughout

### Party Members (AI Agents)

| Order | Agent | Role | Teaches |
|-------|-------|------|---------|
| 1 | The Lorekeeper | Code understanding & Q&A | Research phase of RPI |
| 2 | The Blacksmith | PR creation & testing | Implementation & code quality |
| 3 | The Bored Guy | Repetitive tasks | Unit tests & scaffolding |
| 4 | The Protégé | Full feature development | Task delegation & workflows |
| 5 | The Wizard | Architecture & orchestration | Full RPI with team delegation |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Parent Repo
        CONFIG[../stormthekeep/config.json]
        QUESTS[../stormthekeep/quests/]
        ASSETS[../stormthekeep/assets/]
    end
    
    subgraph Storm the Keep App
        LOADER[Config Loader]
        ENGINE[Quest Engine]
        VERIFY[Verification System]
        STATE[State Manager]
        UI[React UI]
        PERSIST[LocalStorage]
    end
    
    subgraph External Services
        GIT[Git/GitHub API]
        TERM[Terminal/Commands]
        AI[AI Agent Services]
    end
    
    CONFIG --> LOADER
    QUESTS --> LOADER
    ASSETS --> LOADER
    LOADER --> ENGINE
    ENGINE --> VERIFY
    ENGINE --> STATE
    STATE --> PERSIST
    STATE --> UI
    VERIFY --> GIT
    VERIFY --> TERM
    UI --> AI
```

---

## Configuration Schema

### Directory Structure (Parent Repo)

```
parent-repo/
├── stormthekeep/           # Config directory
│   ├── config.json         # Main configuration
│   ├── quests/             # Quest definitions
│   │   ├── lorekeeper/     # Quests for The Lorekeeper
│   │   ├── blacksmith/     # Quests for The Blacksmith
│   │   ├── boredguy/       # Quests for The Bored Guy
│   │   ├── protege/        # Quests for The Protégé
│   │   └── wizard/         # Quests for The Wizard
│   └── assets/             # Custom art/images (optional)
│       ├── banner.png
│       └── custom-theme.css
└── stormTheKeep/           # This app (git submodule)
```

### config.json Schema

```typescript
interface StormTheKeepConfig {
  // Repository metadata
  repo: {
    name: string;
    description: string;
    welcomeMessage: string;
    techStack: string[];
  };
  
  // Agent customization
  agents: {
    lorekeeper?: AgentOverride;
    blacksmith?: AgentOverride;
    boredguy?: AgentOverride;
    protege?: AgentOverride;
    wizard?: AgentOverride;
  };
  
  // Unlock requirements
  progression: {
    questsPerAgent: number;  // Default: 5
    allowSkip: boolean;      // Allow skipping quests
  };
  
  // AI Integration settings
  aiIntegration?: {
    provider: 'roocode' | 'openai' | 'custom';
    endpoint?: string;
  };
}

interface AgentOverride {
  name?: string;           // Custom name
  portrait?: string;       // Path to custom portrait
  unlockMessage?: string;  // Message when unlocked
}
```

### Quest Definition Schema

```typescript
interface Quest {
  id: string;
  title: string;
  description: string;
  agent: 'lorekeeper' | 'blacksmith' | 'boredguy' | 'protege' | 'wizard';
  order: number;
  
  // Quest content
  objectives: QuestObjective[];
  hints?: string[];
  resources?: ResourceLink[];
  
  // Completion criteria
  verification: VerificationConfig;
  
  // Rewards/feedback
  completionMessage: string;
  xpReward?: number;
}

interface QuestObjective {
  id: string;
  description: string;
  verification: VerificationConfig;
}

interface VerificationConfig {
  type: 'manual' | 'file' | 'command' | 'git' | 'env' | 'composite';
  config: ManualVerify | FileVerify | CommandVerify | GitVerify | EnvVerify | CompositeVerify;
}

// Verification type configs
interface ManualVerify {
  confirmationText: string;
}

interface FileVerify {
  path: string;
  condition: 'exists' | 'contains' | 'matches';
  pattern?: string;  // For contains/matches
}

interface CommandVerify {
  command: string;
  expectedOutput?: string;
  exitCode?: number;
}

interface GitVerify {
  type: 'branch' | 'commit' | 'pr' | 'remote';
  name?: string;
  pattern?: string;
}

interface EnvVerify {
  type: 'node' | 'npm' | 'custom';
  version?: string;
  command?: string;
}

interface CompositeVerify {
  operator: 'and' | 'or';
  checks: VerificationConfig[];
}

interface ResourceLink {
  title: string;
  url: string;
  type: 'docs' | 'video' | 'code' | 'external';
}
```

---

## Quest Verification System

```mermaid
flowchart LR
    QUEST[Quest Submitted] --> PARSE[Parse Verification Config]
    PARSE --> TYPE{Verification Type}
    
    TYPE -->|manual| MANUAL[Show Confirmation Dialog]
    TYPE -->|file| FILE[Check File System]
    TYPE -->|command| CMD[Execute Command]
    TYPE -->|git| GIT[Check Git Status]
    TYPE -->|env| ENV[Check Environment]
    TYPE -->|composite| COMP[Run Multiple Checks]
    
    MANUAL --> RESULT
    FILE --> RESULT
    CMD --> RESULT
    GIT --> RESULT
    ENV --> RESULT
    COMP --> RESULT
    
    RESULT{Result} -->|pass| COMPLETE[Mark Complete]
    RESULT -->|fail| FEEDBACK[Show Feedback]
    
    COMPLETE --> PROGRESS[Update Progress]
    FEEDBACK --> HINTS[Show Hints]
```

### Verification Modules

| Module | Purpose | Implementation |
|--------|---------|----------------|
| ManualVerifier | Player self-confirms | Confirmation modal |
| FileVerifier | Check file existence/content | Backend API call |
| CommandVerifier | Run terminal commands | Backend spawns process |
| GitVerifier | Check git state | `simple-git` library |
| EnvVerifier | Check environment | Backend checks |

**Note**: Browser cannot directly access filesystem. We need a lightweight backend (Node.js server) that runs alongside Vite dev server to handle verification.

---

## State Management

Using **Zustand** for simplicity and TypeScript support.

```typescript
interface GameState {
  // Player info
  player: {
    name: string;
    createdAt: Date;
    totalXP: number;
  };
  
  // Party state
  party: {
    unlockedAgents: AgentId[];
    activeAgent: AgentId | null;
  };
  
  // Quest progress
  quests: {
    completed: string[];
    current: string | null;
    objectiveProgress: Record<string, boolean>;
  };
  
  // UI state
  ui: {
    currentScreen: 'intro' | 'hub' | 'quest' | 'party' | 'settings';
    dialogOpen: boolean;
    currentDialog: DialogContent | null;
  };
}
```

### Persistence Strategy

```mermaid
flowchart TB
    STATE[Zustand State] --> MIDDLEWARE[Persist Middleware]
    MIDDLEWARE --> STORAGE[LocalStorage]
    
    subgraph On Load
        STORAGE --> HYDRATE[Hydrate State]
        HYDRATE --> VALIDATE[Validate Against Schema]
        VALIDATE --> STATE
    end
    
    subgraph On Change
        STATE --> DEBOUNCE[Debounce 500ms]
        DEBOUNCE --> SERIALIZE[JSON Serialize]
        SERIALIZE --> STORAGE
    end
```

---

## UI/UX Design

### Screen Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  HEADER - Logo, Player Name, XP Bar                             │
├───────────────┬─────────────────────────────────────────────────┤
│               │                                                 │
│   PARTY       │              MAIN CONTENT                       │
│   SIDEBAR     │                                                 │
│               │   ┌─────────────────────────────────────────┐   │
│   [Agent 1]   │   │                                         │   │
│   [Agent 2]   │   │           ART SPACE                     │   │
│   [Locked]    │   │         (Scene/Quest Art)               │   │
│   [Locked]    │   │                                         │   │
│   [Locked]    │   └─────────────────────────────────────────┘   │
│               │                                                 │
│               │   ┌─────────────────────────────────────────┐   │
│               │   │         QUEST/DIALOG AREA               │   │
│               │   │                                         │   │
│               │   └─────────────────────────────────────────┘   │
│               │                                                 │
├───────────────┴─────────────────────────────────────────────────┤
│  FOOTER - Quest Progress, Action Buttons                        │
└─────────────────────────────────────────────────────────────────┘
```

### Fantasy RPG Theme Elements

- **Color Palette**: Deep purples, golds, parchment tones
- **Typography**: Medieval-inspired headers, readable body text
- **UI Elements**: Stone/wood textures, ornate borders, scroll-like panels
- **Animations**: Subtle particle effects, glowing highlights on progression
- **Sound**: Optional ambient music, quest completion fanfares

### Key Screens

1. **Intro Screen**: Welcome, name entry, lore introduction
2. **Hub Screen**: Party view, quest board, progress overview
3. **Quest Screen**: Active quest details, objectives, verification
4. **Party Screen**: Detailed agent info, unlocked abilities
5. **Settings Screen**: Reset progress, toggle features

---

## AI Agent Integration

### Integration Points

```typescript
interface AgentService {
  // Query the agent for help
  ask(agent: AgentId, question: string): Promise<AgentResponse>;
  
  // Request agent to perform action
  perform(agent: AgentId, action: AgentAction): Promise<ActionResult>;
  
  // Get agent status/capabilities
  getCapabilities(agent: AgentId): AgentCapabilities;
}

interface AgentAction {
  type: 'research' | 'plan' | 'implement' | 'review' | 'delegate';
  context: {
    quest?: Quest;
    files?: string[];
    prompt?: string;
  };
}
```

### Roo Code Mode Mapping

| Agent | Primary Mode | Secondary Modes |
|-------|-------------|-----------------|
| Lorekeeper | ask | architect |
| Blacksmith | code | debug |
| Bored Guy | code | - |
| Protégé | code | orchestrator |
| Wizard | architect | orchestrator |

---

## Project Structure

```
stormTheKeep/
├── public/
│   ├── assets/
│   │   ├── agents/          # Agent portraits
│   │   ├── ui/              # UI elements
│   │   └── backgrounds/     # Scene backgrounds
│   └── sounds/              # Audio files
├── src/
│   ├── components/
│   │   ├── common/          # Shared UI components
│   │   ├── layout/          # Layout components
│   │   ├── quest/           # Quest-related components
│   │   ├── party/           # Party/agent components
│   │   └── dialogs/         # Modal dialogs
│   ├── screens/
│   │   ├── IntroScreen.tsx
│   │   ├── HubScreen.tsx
│   │   ├── QuestScreen.tsx
│   │   ├── PartyScreen.tsx
│   │   └── SettingsScreen.tsx
│   ├── stores/
│   │   ├── gameStore.ts     # Main game state
│   │   ├── questStore.ts    # Quest progress
│   │   └── partyStore.ts    # Party state
│   ├── services/
│   │   ├── configLoader.ts  # Load parent repo config
│   │   ├── verification/    # Verification modules
│   │   │   ├── index.ts
│   │   │   ├── manual.ts
│   │   │   ├── file.ts
│   │   │   ├── command.ts
│   │   │   ├── git.ts
│   │   │   └── env.ts
│   │   └── agents/          # AI agent integration
│   │       ├── index.ts
│   │       └── roocode.ts
│   ├── hooks/
│   │   ├── useQuest.ts
│   │   ├── useParty.ts
│   │   └── useVerification.ts
│   ├── types/
│   │   ├── config.ts
│   │   ├── quest.ts
│   │   ├── agent.ts
│   │   └── game.ts
│   ├── utils/
│   │   ├── storage.ts
│   │   └── theme.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── server/                   # Verification backend
│   ├── index.ts
│   ├── routes/
│   │   ├── verify.ts
│   │   └── config.ts
│   └── services/
│       ├── fileChecker.ts
│       ├── commandRunner.ts
│       └── gitChecker.ts
├── example-config/           # Example for downstream repos
│   ├── config.json
│   └── quests/
│       └── lorekeeper/
│           └── 01-welcome.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── README.md
```

---

## Implementation Phases

### Phase 1: Foundation
- Project scaffold with Vite + React + TypeScript + Tailwind
- Basic state management setup
- Config loader from parent repo
- Basic UI layout with placeholder art spaces

### Phase 2: Quest System
- Quest definition schema implementation
- Quest engine for loading and tracking
- Manual verification flow
- Basic quest UI components

### Phase 3: Verification Backend
- Express server for verification
- File existence/content checking
- Command execution
- Git status checking
- Environment checks

### Phase 4: Party Progression
- Agent unlock system
- Party management UI
- Progression tracking
- XP and rewards

### Phase 5: Polish & Theme
- Fantasy RPG visual theme
- Animations and transitions
- Sound effects (optional)
- Responsive design

### Phase 6: AI Integration
- Agent service abstraction
- Roo Code integration
- Agent-specific capabilities

### Phase 7: Documentation & Examples
- Comprehensive README
- Example configuration
- Downstream repo setup guide

---

## Open Questions

1. **Offline Support**: Should the app work offline, or require connection for AI features?
2. **Multi-player**: Any future plans for team onboarding/leaderboards?
3. **Custom Themes**: How much theming flexibility for downstream repos?
4. **Progress Export**: Should progress be exportable/shareable?

---

## Dependencies

### Frontend
- `react` + `react-dom` - UI framework
- `zustand` - State management
- `react-router-dom` - Routing
- `tailwindcss` - Styling
- `framer-motion` - Animations
- `lucide-react` - Icons

### Backend (Verification Server)
- `express` - HTTP server
- `simple-git` - Git operations
- `cors` - Cross-origin support

### Development
- `vite` - Build tool
- `typescript` - Type safety
- `concurrently` - Run frontend + backend
