# Configuration Guide

This guide explains how to configure Storm the Keep for your repository by defining agents (AI party members) and quests (onboarding tasks).

---

## Quick Setup

Create a `.stk-config` directory in your repository root with this structure:

```
your-repo/
├── stormthekeep/           # The app (git submodule)
└── .stk-config/            # Your configuration
    ├── config.json         # Main configuration
    ├── AGENTS.md           # Agent definitions (optional)
    └── quests/             # Quest definitions
        ├── lorekeeper/
        │   ├── 01-welcome.json
        │   └── 02-explore.json
        ├── blacksmith/
        └── ...
```

---

## Main Configuration (config.json)

The `config.json` file defines your repository's metadata and progression settings.

### Example config.json

```json
{
  "repo": {
    "name": "My Awesome Project",
    "description": "A brief description of what this repository does",
    "welcomeMessage": "Welcome, brave developer! Your journey through our codebase begins here.",
    "techStack": ["TypeScript", "React", "PostgreSQL", "Docker"],
    "repoUrl": "https://github.com/your-org/your-repo"
  },
  "agents": {
    "lorekeeper": {
      "unlockMessage": "The Lorekeeper emerges from the documentation. 'Ah, a new seeker of knowledge! Let me guide you through the sacred texts of this codebase.'"
    },
    "blacksmith": {
      "unlockMessage": "The Blacksmith looks up from the forge. 'Ready to craft some quality code? Let's forge PRs that will stand the test of time.'"
    }
  },
  "progression": {
    "questsPerAgent": 3,
    "allowSkip": false,
    "showLockedQuests": true
  },
  "aiIntegration": {
    "provider": "roocode"
  }
}
```

### Configuration Options

| Field | Description |
|-------|-------------|
| `repo.name` | Display name for your repository |
| `repo.description` | Short description shown during onboarding |
| `repo.welcomeMessage` | Welcome text on the intro screen |
| `repo.techStack` | Array of technologies (displayed as badges) |
| `repo.repoUrl` | Link to your repository |
| `agents.<id>.unlockMessage` | Custom message when an agent is unlocked |
| `progression.questsPerAgent` | Quests required to unlock the next agent |
| `progression.allowSkip` | Whether players can skip quests |
| `progression.showLockedQuests` | Show locked quests as previews |

---

## Defining Agents (AGENTS.md)

Agents are AI party members that help developers during onboarding. You can customize their personalities using an `AGENTS.md` file following the [agents.md specification](https://agents.md/).

### Example AGENTS.md

```markdown
---
name: Lorekeeper
description: The keeper of ancient code knowledge, specializing in research and understanding
prompt: |
  You are **The Lorekeeper**, an ancient scholar who has studied this codebase for centuries.
  
  ## Your Role
  You help developers with the **Research** phase of RPI - Research, Plan, Implement.
  Your specialty is explaining code, revealing connections between files, and answering
  questions about why things work the way they do.
  
  ## Repository Context
  - This is a [describe your project]
  - Tech Stack: [your technologies]
  - Key directories: src/api (REST endpoints), src/models (database models)
  
  ## Guidelines
  - Always explain the WHY behind code decisions
  - Reference specific files and line numbers when possible
  - Encourage curiosity and exploration

---
name: Blacksmith
description: The forger of pull requests, focused on code quality and implementation
prompt: |
  You are **The Blacksmith**, a master craftsman who forges code into production-ready PRs.
  
  ## Your Role
  You help developers with the **Implement** phase of RPI.
  Your specialty is creating pull requests, ensuring test coverage, and preparing
  code for review.
  
  ## Repository-Specific Guidelines
  - PRs must include unit tests (we use Jest)
  - All code must pass ESLint checks
  - Commit messages follow conventional commits format
  
  ## Guidelines
  - Focus on code quality, tests, and PR best practices
  - Suggest improvements to make code more robust
  - Help structure PRs with good descriptions
```

### Default Agents

Storm the Keep includes five default agents:

| Agent | Specialty | RPI Phase |
|-------|-----------|-----------|
| 📚 **Lorekeeper** | Code understanding & Q&A | Research |
| 🔨 **Blacksmith** | PR creation & testing | Implement |
| 😴 **Bored Guy** | Repetitive tasks & tests | Implement |
| 🌟 **Protégé** | Full feature development | Plan + Implement |
| 🧙 **Wizard** | Architecture & orchestration | Full RPI |

---

## Creating Quests

Quests are onboarding tasks that teach developers about your codebase. Each quest belongs to an agent and has objectives that must be completed.

### Quest File Structure

Place quest files in `.stk-config/quests/<agent-id>/`:

```
quests/
├── lorekeeper/
│   ├── 01-welcome.json
│   ├── 02-explore-architecture.json
│   └── 03-understand-data-flow.json
├── blacksmith/
│   ├── 01-setup-dev-env.json
│   └── 02-first-pr.json
└── boredguy/
    └── 01-write-tests.json
```

### Example Quest

```json
{
  "id": "lorekeeper-01-welcome",
  "title": "Welcome to the Codebase",
  "description": "Get familiar with our repository structure and core concepts.",
  "agent": "lorekeeper",
  "order": 1,
  "storyText": "Every great journey begins with understanding where you are. Let me show you around this realm...",
  "objectives": [
    {
      "id": "obj-readme",
      "description": "Read the project README",
      "verification": {
        "type": "manual",
        "config": {
          "confirmationText": "I have read the README"
        }
      }
    },
    {
      "id": "obj-run-app",
      "description": "Start the development server",
      "verification": {
        "type": "command",
        "config": {
          "command": "curl -s http://localhost:3000/health",
          "expectedExitCode": 0
        }
      }
    }
  ],
  "hints": [
    "The README is in the repository root",
    "Use 'npm run dev' to start the server",
    "Open your File browser to browse the folder structure, or simply ask me about it above!"
  ],
  "resources": [
    {
      "title": "Getting Started Guide",
      "url": "https://docs.example.com/getting-started",
      "type": "docs"
    }
  ],
  "completionMessage": "Excellent work! You now understand the lay of the land.",
  "xpReward": 100
}
```

### Quest Fields

| Field | Required | Description |
|-------|----------|-------------|
| `id` | Yes | Unique identifier for the quest |
| `title` | Yes | Display title |
| `description` | Yes | Brief description of the quest |
| `agent` | Yes | Agent ID (`lorekeeper`, `blacksmith`, `boredguy`, `protege`, `wizard`) |
| `order` | Yes | Display order within the agent's quests |
| `storyText` | No | Narrative text for immersion |
| `objectives` | Yes | Array of objectives to complete |
| `hints` | No | Array of hint strings |
| `resources` | No | Array of helpful links |
| `completionMessage` | No | Message shown on completion |
| `xpReward` | No | XP awarded (default: 100) |

---

## Verification Types

Quest objectives can be verified in several ways:

### Manual Verification

Player self-confirms completion:

```json
{
  "type": "manual",
  "config": {
    "confirmationText": "I have completed this task"
  }
}
```

### File Verification

Check if files exist or contain specific content:

```json
{
  "type": "file",
  "config": {
    "path": "src/components/MyComponent.tsx",
    "condition": "exists"
  }
}
```

**Conditions:** `exists`, `not-exists`, `contains`, `matches`

For `contains` or `matches`:
```json
{
  "type": "file",
  "config": {
    "path": ".env",
    "condition": "contains",
    "content": "DATABASE_URL="
  }
}
```

### Command Verification

Run a command and check the exit code:

```json
{
  "type": "command",
  "config": {
    "command": "npm test",
    "expectedExitCode": 0
  }
}
```

### Git Verification

Check repository state:

```json
{
  "type": "git",
  "config": {
    "type": "branch-exists",
    "name": "feature/my-feature"
  }
}
```

**Git types:**
- `branch-exists` - Check if a branch exists
- `branch-current` - Check current branch name
- `has-commits` - Check if branch has commits
- `file-staged` - Check if a file is staged
- `clean-working-tree` - No uncommitted changes
- `remote-exists` - Check if remote exists

### Environment Verification

Check development environment setup:

```json
{
  "type": "env",
  "config": {
    "type": "node-version",
    "minVersion": "18.0.0"
  }
}
```

**Env types:** `node-version`, `npm-version`, `command-exists`, `env-var`, `custom`

### Composite Verification

Combine multiple checks:

```json
{
  "type": "composite",
  "config": {
    "operator": "and",
    "checks": [
      { "type": "file", "config": { "path": "src/index.ts", "condition": "exists" } },
      { "type": "command", "config": { "command": "npm run lint", "expectedExitCode": 0 } }
    ]
  }
}
```

**Operators:** `and` (all must pass), `or` (any must pass)

---

## Example: Complete Onboarding Setup

Here's a complete example for a typical web application:

### config.json

```json
{
  "repo": {
    "name": "Acme Web App",
    "description": "Our customer-facing web application",
    "welcomeMessage": "Welcome to the Acme team! Let's get you up to speed.",
    "techStack": ["React", "TypeScript", "GraphQL", "PostgreSQL"],
    "repoUrl": "https://github.com/acme/web-app"
  },
  "progression": {
    "questsPerAgent": 2,
    "allowSkip": false,
    "showLockedQuests": true
  }
}
```

### quests/lorekeeper/01-architecture.json

```json
{
  "id": "lorekeeper-architecture",
  "title": "Understanding Our Architecture",
  "description": "Learn how our application is structured",
  "agent": "lorekeeper",
  "order": 1,
  "storyText": "Before you can build, you must understand what has been built...",
  "objectives": [
    {
      "id": "explore-src",
      "description": "Explore the src/ directory structure",
      "verification": { "type": "manual", "config": { "confirmationText": "I understand the directory structure" } }
    },
    {
      "id": "find-entry",
      "description": "Locate the application entry point",
      "verification": { "type": "manual", "config": { "confirmationText": "I found src/main.tsx" } }
    }
  ],
  "hints": ["Look for main.tsx or index.tsx", "The src/ folder contains all application code"],
  "completionMessage": "You now understand our architecture!",
  "xpReward": 100
}
```

### quests/blacksmith/01-first-pr.json

```json
{
  "id": "blacksmith-first-pr",
  "title": "Your First Pull Request",
  "description": "Create a branch and submit your first PR",
  "agent": "blacksmith",
  "order": 1,
  "storyText": "Time to forge your first contribution...",
  "objectives": [
    {
      "id": "create-branch",
      "description": "Create a feature branch",
      "verification": {
        "type": "git",
        "config": { "type": "branch-current", "name": "feature/*" }
      }
    },
    {
      "id": "make-change",
      "description": "Add yourself to CONTRIBUTORS.md",
      "verification": {
        "type": "file",
        "config": { "path": "CONTRIBUTORS.md", "condition": "exists" }
      }
    }
  ],
  "completionMessage": "Your first PR is ready! The Blacksmith approves.",
  "xpReward": 150
}
```

---

## Tips for Great Quests

1. **Start simple** - First quests should be easy wins to build confidence
2. **Be specific** - Reference actual files and paths in your repository
3. **Teach why** - Use story text to explain the reasoning behind practices
4. **Progressive difficulty** - Each quest should build on previous knowledge
5. **Real tasks** - Make quests accomplish real onboarding goals (set up env, understand architecture, make first PR)
6. **Include resources** - Link to relevant documentation and guides
7. **Encourage AI interaction** - Especially for Lorekeeper quests, hint users to ask the AI questions
8. **Use absolute URLs for resources** - Resources should link to absolute URLs in your documentation system, not relative paths inside the repository

---

## Quest Hints Guidelines

Hints should guide users through the quest objectives. For Lorekeeper quests especially, include hints that encourage users to interact with the AI agent:

```json
"hints": [
  "Start by opening README.md in the root of the project",
  "Use your file explorer or IDE to browse the folder structure",
  "Open your File browser to browse the folder structure, or simply ask me about it above!",
  "Not sure where to find something? Just ask me - I know this codebase well!"
]
```

Good hint patterns:
- **Navigation hints**: "Open your File browser to explore the docs/ directory"
- **AI interaction hints**: "Ask me about the architecture above and I'll explain it!"
- **Combined hints**: "Browse the src/ folder, or ask me to explain how the components are organized!"

---

## Resource URL Guidelines

Resources in quests should link to **absolute URLs** rather than relative paths within the repository. This ensures:
- Links work correctly regardless of where Storm the Keep is deployed
- Users are directed to the canonical documentation location
- Resources remain accessible even when browsing quests outside the IDE

### Do NOT use relative paths:
```json
"resources": [
  {
    "title": "Architecture Docs",
    "url": "./docs/architecture.md",  // ❌ Don't do this
    "type": "docs"
  }
]
```

### DO use absolute URLs:
```json
"resources": [
  {
    "title": "Architecture Docs",
    "url": "https://docs.example.com/architecture",  // ✅ Use absolute URLs
    "type": "docs"
  }
]
```

When running `npm run install-config`, you'll be prompted for your documentation base URL, which will be used to generate proper resource links.

---

## Need Help?

Check the `example-config/` directory in Storm the Keep for complete working examples.
