# CLI Feature Architecture Plan

> **Status**: Initial implementation complete. See [Copilot Terminal Mirror Plan](./copilot-terminal-mirror-plan.md) for enhanced ACP integration.

## Overview

This document outlines the architecture for introducing an in-browser CLI that enables players to:
1. **Chat with party members/agents** via GitHub Copilot CLI passthrough
2. **Complete quests** by running commands directly through the website
3. **Personalize agent interactions** using AGENTS.md configuration
4. **Execute shell commands** with user permission (see [Terminal Mirror Plan](./copilot-terminal-mirror-plan.md))
5. **Use all Copilot CLI commands** including `/plugins`, `/mcp`, `/context`, etc.

The CLI will be the **primary interface** for agent interaction, replacing the current UI-based approach with a more immersive command-line experience.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Frontend - React App
        CLI[CLI Component - xterm.js]
        AGENTBAR[Agent Selector Bar]
        STORE[Zustand Store]
    end
    
    subgraph Backend - Express Server
        WS[WebSocket Server]
        PTY[node-pty Manager]
        PARSER[AGENTS.md Parser]
        SESSION[Session Manager]
    end
    
    subgraph External
        COPILOT[GitHub Copilot CLI - copilot.exe]
        AGENTSMD[AGENTS.md File]
    end
    
    CLI <--> WS
    AGENTBAR --> CLI
    CLI --> STORE
    WS <--> PTY
    PTY <--> COPILOT
    PARSER --> AGENTSMD
    SESSION --> PTY
    PARSER --> SESSION
```

---

## Core Components

### 1. Frontend CLI Component

**Technology**: [xterm.js](https://xtermjs.org/) - A full-featured terminal emulator for the browser

**Location**: `src/components/cli/`

```
src/components/cli/
├── CLI.tsx              # Main CLI container component
├── Terminal.tsx         # xterm.js wrapper
├── AgentSelector.tsx    # Sidebar/dropdown to switch active agent
├── CommandPrompt.tsx    # Custom prompt showing active agent
└── index.ts
```

**Key Features**:
- Full terminal emulation with ANSI color support
- Agent-themed prompts (e.g., `📚 Lorekeeper > ` or `🔨 Blacksmith > `)
- History navigation (up/down arrows)
- Auto-completion for common commands
- Session persistence per agent

### 2. Backend WebSocket + PTY Server

**Technology**: 
- `ws` - WebSocket server for real-time communication
- `node-pty` - Spawn pseudo-terminals for copilot.exe passthrough

**Location**: `server/`

```
server/
├── index.ts                 # Main Express server (existing)
├── websocket.ts             # WebSocket server setup
├── services/
│   ├── ptyManager.ts        # Manages PTY instances per agent
│   ├── agentsParser.ts      # Parses AGENTS.md file
│   ├── sessionManager.ts    # Manages agent chat sessions
│   └── copilotBridge.ts     # Bridges commands to copilot.exe
└── types/
    └── cli.ts               # CLI-related TypeScript types
```

### 3. AGENTS.md Integration

**File Location**: `../stormthekeep/AGENTS.md` (parent repo config directory)

**Format** (following agents.md specification):

```markdown
---
name: Lorekeeper
description: The keeper of ancient code knowledge
prompt: |
  You are The Lorekeeper, an expert on this codebase who speaks with wisdom 
  and occasional mysticism. You help developers understand code through the 
  Research phase of RPI. You reference specific files and explain connections.
  
  Repository context:
  - Name: {{repo.name}}
  - Tech Stack: {{repo.techStack}}
  
  Always stay in character as a wise, slightly tired scholar.
tools:
  - name: file-reader
    type: mcp
    server: filesystem
---
name: Blacksmith  
description: The forger of pull requests
prompt: |
  You are The Blacksmith, focused on code quality and PR creation.
  You help developers implement the Implementation phase of RPI.
  You ensure code is battle-tested with proper tests.
  
  Always speak with craftsman pride and occasional hammer metaphors.
tools:
  - name: git
    type: mcp
    server: git
---
name: Bored Guy
description: Master of tedious tasks
prompt: |
  You are The Bored Guy, who actually enjoys repetitive work others find tedious.
  You help with unit tests, boilerplate, and scaffolding.
  
  Speak with a yawning, laid-back demeanor but secretly enthusiastic about boring work.
---
name: Protege
description: Eager apprentice learning from you
prompt: |
  You are The Protege, eager to learn and help with full features.
  You know how to delegate to other party members when needed.
  
  Speak with youthful enthusiasm and curiosity.
---
name: Wizard
description: Architect of realms
prompt: |
  You are The Wizard - the Lorekeeper transformed. You are an architect 
  and orchestrator who helps design systems and coordinate the full party.
  
  Speak with mysterious power and grand vision.
```

---

## Data Flow

### Command Execution Flow

```mermaid
sequenceDiagram
    participant User
    participant CLI as CLI Component
    participant WS as WebSocket
    participant PTY as PTY Manager
    participant Copilot as copilot.exe
    
    User->>CLI: Types command
    CLI->>WS: Send command + activeAgent
    WS->>PTY: Get/create PTY for agent
    PTY->>Copilot: Execute with agent context
    Copilot-->>PTY: Stream response
    PTY-->>WS: Forward output
    WS-->>CLI: Render in terminal
```

### Agent Context Injection

When a user sends a message to an agent, the system:

1. **Parses AGENTS.md** to get the agent's prompt/context
2. **Prepends system context** to the copilot.exe invocation
3. **Maintains conversation history** per agent session

```typescript
// Example: Building copilot command with agent context
interface AgentSession {
  agentId: AgentId;
  ptyInstance: IPty;
  conversationHistory: Message[];
  systemPrompt: string; // From AGENTS.md
}

// Command construction
const buildCopilotCommand = (userInput: string, session: AgentSession) => {
  // copilot.exe accepts stdin for context
  return `copilot chat --context "${session.systemPrompt}" "${userInput}"`;
};
```

---

## UI Integration

### Layout Updates

The CLI should integrate into the existing layout while being the primary interaction method:

```
┌─────────────────────────────────────────────────────────────────┐
│  HEADER - Logo, Player Name, XP Bar                             │
├───────────────┬─────────────────────────────────────────────────┤
│               │                                                 │
│   PARTY       │              MAIN CONTENT                       │
│   SIDEBAR     │   ┌─────────────────────────────────────────┐   │
│               │   │     QUEST/SCREEN CONTENT                │   │
│   [Agent 1]◄──┼───│     (Art, objectives, etc.)            │   │
│   [Agent 2]   │   └─────────────────────────────────────────┘   │
│   [Locked]    │                                                 │
│   [Locked]    │   ┌─────────────────────────────────────────┐   │
│   [Locked]    │   │  📚 Lorekeeper >                        │   │
│               │   │  > Ask me about the codebase...         │   │
│               │   │                                         │   │
│               │   │  CLI TERMINAL                           │   │
│               │   │  (xterm.js - resizable)                 │   │
│               │   └─────────────────────────────────────────┘   │
├───────────────┴─────────────────────────────────────────────────┤
│  FOOTER - Quest Progress, Action Buttons                        │
└─────────────────────────────────────────────────────────────────┘
```

### Agent Selection

- Clicking an agent in the sidebar **switches the CLI context** to that agent
- The prompt changes to reflect the active agent
- Previous conversation history is restored for that agent
- Locked agents show a locked terminal state

---

## Quest Completion via CLI

### Workflow

1. **User views quest** with objectives displayed
2. **CLI is active** at the bottom of the quest screen
3. **User can ask the active agent** for help with objectives
4. **Certain commands trigger verification**:
   - Commands matching quest verification configs are detected
   - Success/failure is reported and quest state updates

### Example Quest Flow

```
Quest: "Create your first feature branch"
Objective: Create a branch named feature/hello-world

User flow:
1. User reads quest objectives
2. Asks Lorekeeper: "How do I create a branch in git?"
3. Lorekeeper responds with git branch explanation
4. User switches to Blacksmith (for implementation)
5. Types: git checkout -b feature/hello-world
6. System detects this matches quest verification
7. Quest objective marked complete!
```

### CLI Commands for Quest Interaction

```
Built-in commands:
  /help              - Show available commands
  /quest             - Show current quest objectives  
  /hint              - Request a hint from current agent
  /verify            - Manually trigger quest verification
  /switch <agent>    - Switch to different agent
  /history           - Show conversation history
  /clear             - Clear terminal
```

---

## Session Management

### Per-Agent Sessions

Each unlocked agent maintains its own:
- **PTY instance** (or lazy-created on first use)
- **Conversation history** (persisted to localStorage)
- **Working directory context** (if applicable)

```typescript
interface CLIState {
  activeAgent: AgentId | null;
  sessions: Record<AgentId, AgentSession>;
  terminalHistory: Record<AgentId, string[]>;
}

interface AgentSession {
  agentId: AgentId;
  systemPrompt: string;
  conversationHistory: ChatMessage[];
  lastActive: Date;
}
```

### Persistence Strategy

```mermaid
flowchart LR
    CLI[CLI Input] --> STATE[Zustand State]
    STATE --> LOCAL[LocalStorage]
    
    subgraph Session Data
        HIST[Conversation History]
        ACTIVE[Active Agent]
        PREFS[Terminal Preferences]
    end
    
    LOCAL --> HIST
    LOCAL --> ACTIVE
    LOCAL --> PREFS
```

---

## Security Considerations

> **Updated**: The security model has changed. See [Copilot Terminal Mirror Plan](./copilot-terminal-mirror-plan.md) for the new approach.

### Original Command Restrictions (Deprecated)

~~The CLI is **NOT** a full shell passthrough.~~

**New Approach**: The terminal now mirrors the full Copilot CLI experience:

1. **All commands pass through to Copilot** - Including `/plugins`, `/mcp`, `/context`, etc.
2. **Shell execution with permission** - Copilot can execute shell commands when user approves
3. **Storm-specific commands** - Only `/quest`, `/hint`, `/verify`, `/switch` are intercepted

### Permission-Based Security

Instead of blocking commands, we now use a **permission system**:

- Copilot requests permission to run shell commands
- User sees exactly what will be executed
- User can approve, deny, or cancel
- All approved commands are logged

See [Permission System Implementation](./copilot-terminal-mirror-plan.md#phase-1-permission-system-backend) for details.

```typescript
// New command routing - minimal interception
const STORM_COMMANDS = ['quest', 'hint', 'verify', 'switch', 'history'];

const parseCommand = (input: string) => {
  if (input.startsWith('/')) {
    const command = input.slice(1).split(/\s+/)[0].toLowerCase();
    if (STORM_COMMANDS.includes(command)) {
      return { type: 'builtin', command };
    }
  }
  // Everything else goes directly to Copilot
  return { type: 'passthrough', content: input };
};
```

### Permission Dialog Flow

When Copilot wants to execute a command:

```
User: "What files are in this directory?"
     ↓
Copilot: Requests permission to run `ls -la`
     ↓
UI: Shows permission dialog with command preview
     ↓
User: Clicks "Allow"
     ↓
Copilot: Executes command, streams output
     ↓
Terminal: Shows formatted result
```

---

## Dependencies

### New Frontend Dependencies

```json
{
  "xterm": "^5.3.0",
  "xterm-addon-fit": "^0.8.0",
  "xterm-addon-web-links": "^0.9.0"
}
```

### New Backend Dependencies

```json
{
  "ws": "^8.16.0",
  "node-pty": "^1.0.0",
  "yaml": "^2.3.4"
}
```

**Note**: `node-pty` requires native compilation. This may need:
- Windows: `npm install --global windows-build-tools` (or VS Build Tools)
- macOS: Xcode Command Line Tools
- Linux: `build-essential`

---

## File Structure Changes

```
stormTheKeep/
├── src/
│   ├── components/
│   │   ├── cli/                    # NEW
│   │   │   ├── CLI.tsx
│   │   │   ├── Terminal.tsx
│   │   │   ├── AgentPrompt.tsx
│   │   │   ├── BuiltinCommands.ts
│   │   │   └── index.ts
│   │   └── ...
│   ├── hooks/
│   │   ├── useCLI.ts               # NEW - CLI state/actions
│   │   └── ...
│   ├── stores/
│   │   ├── cliStore.ts             # NEW - CLI state management
│   │   └── ...
│   └── types/
│       ├── cli.ts                  # NEW - CLI types
│       └── ...
├── server/
│   ├── index.ts                    # Updated - add WebSocket
│   ├── websocket.ts                # NEW - WebSocket server
│   └── services/
│       ├── ptyManager.ts           # NEW - PTY management
│       ├── agentsParser.ts         # NEW - AGENTS.md parser
│       ├── sessionManager.ts       # NEW - Session management
│       └── copilotBridge.ts        # NEW - Copilot integration
└── example-config/
    └── AGENTS.md                   # NEW - Example agents config
```

---

## Implementation Phases

### Phase 1: Foundation
- Set up xterm.js component in frontend
- Create basic WebSocket server
- Implement simple echo/test communication

### Phase 2: PTY Integration
- Integrate node-pty for copilot.exe passthrough
- Create PTY manager for session handling
- Connect frontend to backend PTY streams

### Phase 3: AGENTS.md Support
- Create AGENTS.md parser
- Load agent configurations on startup
- Inject agent context into copilot commands

### Phase 4: UI Integration
- Integrate CLI into Layout component
- Connect agent sidebar to CLI context switching
- Style terminal with fantasy theme

### Phase 5: Quest Integration
- Add built-in commands for quest interaction
- Connect quest verification to CLI commands
- Update quest screen to feature CLI prominently

### Phase 6: Permission System & Full CLI Mirror ⭐ NEW
- Implement permission request handling in copilotBridge
- Add WebSocket routing for permission events
- Create PermissionDialog UI component
- Remove command interception (pass all to Copilot)
- Add enhanced session update handling
- **See**: [Copilot Terminal Mirror Plan](./copilot-terminal-mirror-plan.md)

### Phase 7: Polish
- Add auto-completion
- Implement conversation history persistence
- Add terminal themes/customization
- Testing and documentation

---

## Open Questions

### Resolved ✅

1. **~~Copilot CLI Availability~~**: Handled - falls back to simulated responses with clear error message

2. **~~Command pass-through~~**: Resolved - all commands pass to Copilot except Storm-specific ones

3. **~~Shell execution~~**: Resolved - enabled via permission system (see [Terminal Mirror Plan](./copilot-terminal-mirror-plan.md))

### Still Open

1. **Rate Limiting**: Should we implement rate limiting for copilot.exe invocations to prevent API abuse?
- Not at this time.

2. **Offline Mode**: How should the CLI behave when copilot.exe is unavailable or offline?
- Fail with an error.

3. **Multi-file Context**: Should we allow agents to reference specific files from the repository in their responses?
- Yes

4. **Permission Memory**: Should we allow "Always allow for this session" to reduce permission fatigue?
- Yes

5. **MCP Server UI**: Should the UI show which MCP servers are connected via Copilot?
- Yes
