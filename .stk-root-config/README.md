# Storm the Keep - Root Agent Configuration

This directory contains the **root/base configuration** for all Storm the Keep agents. These configurations provide core instructions, safety guidelines, and permissions that are **inherited** by all downstream repositories.

## Two-Tier Configuration System

Storm the Keep uses a two-tier agent configuration system:

### 1. Root Configuration (This Directory)
- **Location**: `.stk-root-config/` in the Storm the Keep repository
- **Purpose**: Defines core agent behavior, safety guidelines, and permissions
- **Components**:
  - `AGENTS.md` - Base agent definitions with generic role names
  - `agents-config.json` - Maps agent IDs to roles and permissions
- **Cannot be overridden by downstream repos**: Permissions and core safety guidelines

### 2. Repository Configuration
- **Location**: `.stk-config/` or `example-config/` in downstream repos
- **Purpose**: Customizes agent personality, names, and context
- **Components**:
  - `AGENTS.md` - Repository-specific agent names and personality
  - `config.json` - Repository metadata and unlock messages
- **Inherits from root**: All core instructions and safety guidelines

## Agent Role Definitions

The root configuration defines five generic agent roles:

1. **Research Agent** - Knowledge expert (read-only)
   - Cannot edit code or run commands
   - Specializes in understanding and explaining

2. **Quality Agent** - Code quality specialist
   - Cannot edit code but can run commands
   - Focuses on testing and PR workflows

3. **Implementation Agent** - Tedious task specialist
   - Can edit code and run commands
   - Handles repetitive implementation work

4. **Feature Agent** - Full-feature coordinator
   - Can edit code and run commands
   - Implements complete features with delegation

5. **Architecture Agent** - System architect
   - Can edit code and run commands
   - Designs systems and orchestrates workflows

## Mapping to Agent IDs

The `agents-config.json` file maps specific agent IDs to these generic roles:

```json
{
  "agents": {
    "lorekeeper": { "role": "Research Agent", ... },
    "blacksmith": { "role": "Quality Agent", ... },
    "boredguy": { "role": "Implementation Agent", ... },
    "protege": { "role": "Feature Agent", ... },
    "wizard": { "role": "Architecture Agent", ... }
  }
}
```

## How Merging Works

When Storm the Keep initializes:

1. **Load root config**: Read base instructions and permissions
2. **Load repo config**: Read custom names and personality
3. **Merge**: Combine root + repo for each agent
   - Agent name: From repo config (e.g., "The Lorekeeper")
   - Core instructions: From root config (safety, capabilities)
   - Personality: Appended from repo config
   - Permissions: **Always** from root config (cannot be overridden)

### Example Merge

**Root (Research Agent)**:
```markdown
You are a Research Agent specializing in understanding code.
## Safety Guidelines
- NEVER edit files or write code
- NEVER execute shell commands
```

**Repo (Lorekeeper)**:
```markdown
You are The Lorekeeper, an ancient scholar who has studied
this codebase for centuries. You speak with wisdom and patience.
```

**Merged Result**:
```markdown
You are a Research Agent specializing in understanding code.
## Safety Guidelines
- NEVER edit files or write code
- NEVER execute shell commands

---

## Repository-Specific Context

You are The Lorekeeper, an ancient scholar who has studied
this codebase for centuries. You speak with wisdom and patience.
```

## Benefits

1. **Safety**: Core safety guidelines cannot be bypassed by downstream repos
2. **Consistency**: All repos get the same core agent behavior
3. **Flexibility**: Repos can customize personality and context
4. **Maintainability**: Update core instructions once, applies everywhere
5. **Control**: Permissions are centrally managed

## Modifying Root Configuration

⚠️ **Important**: Changes to root configuration affect **all** Storm the Keep instances!

- Core instructions should be generic and universally applicable
- Permissions should be carefully considered for security
- Safety guidelines must be comprehensive
- Test changes across multiple repo types

## For Downstream Repos

When creating a custom Storm the Keep configuration:

1. **Do**: Customize agent names and personality
2. **Do**: Add repository-specific context
3. **Do**: Customize unlock messages and descriptions
4. **Don't**: Try to override permissions (they're ignored)
5. **Don't**: Conflict with core safety guidelines
6. **Don't**: Remove or weaken safety instructions

See `example-config/AGENTS.md` for examples of good repository-specific customization.
