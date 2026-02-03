# UI/UX Rework: Party-Centric Navigation

## Overview

Rework the application navigation flow to make party members (agents) the primary entry points, replacing the quest board as the main hub. Each agent will have a dedicated page with their own terminal and quests.

## Current Architecture

```mermaid
flowchart TD
    Home[Home - Quest Board] --> QuestDetail[Quest Detail Page]
    Home --> Party[Party Screen]
    Party --> Home
    
    CLI[Global CLI Panel] --> |Bottom of all pages| Home
    CLI --> Party
    CLI --> QuestDetail
    
    Sidebar[Sidebar] --> Home
    Sidebar --> Party
```

**Current Flow:**
- Home page (`/`) = Quest Board showing all quests grouped by agent
- Party page (`/party`) = Shows all party members as cards
- Quest page (`/quest/:questId`) = Quest details with verification
- CLI panel = Fixed at bottom of screen, shared across all pages
- Sessions persist in localStorage across browser refreshes

## Proposed Architecture

```mermaid
flowchart TD
    Home[Home - Party Selection] --> Agent[Agent Page]
    Agent --> |Inline Quest Expansion| Agent
    
    subgraph AgentPage[Agent Page - /agent/:agentId]
        Terminal[Embedded Terminal]
        Quests[Agent Quests List]
        QuestExpanded[Expanded Quest Details]
    end
    
    Sidebar[Sidebar - Simplified] --> Home
    Sidebar --> Settings
```

**New Flow:**
- Home page (`/`) = Party member selection with clickable agent cards/portraits
- Agent page (`/agent/:agentId`) = Individual agent with:
  - Embedded terminal (not at bottom - part of page layout)
  - Agent's quests with inline expansion for details/verification
- Remove Quest Board page (replaced by agent-filtered quests)
- Remove Party page (merged into home)
- Remove Quest Detail page (merged inline on agent page)
- Sessions persist only in-memory during browser session

## Implementation Plan

### Phase 1: Create New Agent Page

#### 1.1 Create `AgentScreen.tsx`
New screen component at [`src/screens/AgentScreen.tsx`](src/screens/AgentScreen.tsx)

**Layout Structure:**
```
+------------------------------------------+
|              Agent Header                 |
|  [Portrait] Name - Title                 |
|  Level X | Progress Bar                  |
+------------------------------------------+
|                                          |
|  +----------------+  +----------------+  |
|  |                |  |                |  |
|  |   Terminal     |  |  Quest List    |  |
|  |   Panel        |  |  - Quest 1     |  |
|  |                |  |  - Quest 2 ▼   |  |
|  |                |  |    [Expanded]  |  |
|  |                |  |  - Quest 3     |  |
|  +----------------+  +----------------+  |
|                                          |
+------------------------------------------+
```

**Key Features:**
- Two-column layout: Terminal on left, Quests on right
- Terminal uses existing [`Terminal.tsx`](src/components/cli/Terminal.tsx:26) component
- Quest list with expandable inline details
- Quest verification runs inline (no navigation)

#### 1.2 Create `InlineQuestCard.tsx`
New component at [`src/components/quest/InlineQuestCard.tsx`](src/components/quest/InlineQuestCard.tsx)

**Features:**
- Collapsed state: Title, description snippet, status icon, XP reward
- Expanded state: Full quest details, objectives, hints, resources, verification controls
- Integrate verification logic from [`QuestScreen.tsx`](src/screens/QuestScreen.tsx:102)
- Animation for expand/collapse using framer-motion

### Phase 2: Rework Home Page

#### 2.1 Modify `HubScreen.tsx`
Transform [`src/screens/HubScreen.tsx`](src/screens/HubScreen.tsx:21) to show party members as the primary content.

**Changes:**
- Remove quest board display logic
- Add party member grid/gallery as clickable cards
- Clicking an agent navigates to `/agent/:agentId`
- Keep the main art banner
- Show agent unlock status and progress

**Layout:**
```
+------------------------------------------+
|           Main Art Banner                |
|        "Storm the Keep"                  |
+------------------------------------------+
|                                          |
|   +--------+  +--------+  +--------+     |
|   | Agent  |  | Agent  |  | Agent  |     |
|   | Card 1 |  | Card 2 |  | Card 3 |     |
|   +--------+  +--------+  +--------+     |
|                                          |
|   +--------+  +--------+                 |
|   | Agent  |  | Agent  |                 |
|   | Card 4 |  | Card 5 |                 |
|   +--------+  +--------+                 |
|                                          |
+------------------------------------------+
```

### Phase 3: Update Routing and Navigation

#### 3.1 Modify `App.tsx`
Update [`src/App.tsx`](src/App.tsx:30) routes:

**Remove:**
- `/quest/:questId` route (QuestScreen)
- `/party` route (PartyScreen)

**Add:**
- `/agent/:agentId` route (AgentScreen)

**Keep:**
- `/` route (HubScreen - now party-focused)
- `/settings` route (SettingsScreen)

#### 3.2 Modify `Sidebar.tsx`
Update [`src/components/layout/Sidebar.tsx`](src/components/layout/Sidebar.tsx:10):

**Remove:**
- Quest Board link
- Party link

**Keep/Modify:**
- Party members list (now navigates to agent pages instead of selecting)
- Settings link
- Collapse toggle

#### 3.3 Modify `Layout.tsx`
Update [`src/components/layout/Layout.tsx`](src/components/layout/Layout.tsx:14):

**Remove:**
- Global CLI panel at bottom of screen
- CLI-related padding calculations

The terminal will now only appear on agent pages.

### Phase 4: Session State Management

#### 4.1 Modify `cliStore.ts`
Update [`src/stores/cliStore.ts`](src/stores/cliStore.ts:12):

**Changes:**
- Remove localStorage persistence (session-only)
- Keep the existing session-per-agent architecture
- Sessions remain alive in Zustand state while browser is open
- Switching between agent pages preserves each agents conversation

**Before:**
```typescript
export const useCLIStore = create<CLIStore>()(
  persist(
    (set, get) => ({
      // ...
    }),
    {
      name: 'storm-the-keep-cli',
      partialize: (state) => ({
        activeAgent: state.activeAgent,
        sessions: state.sessions,
      }),
      // ...
    }
  )
);
```

**After:**
```typescript
export const useCLIStore = create<CLIStore>()(
  (set, get) => ({
    // Same state and actions, no persist wrapper
  })
);
```

### Phase 5: Component Updates

#### 5.1 Create Embedded Terminal Wrapper
New component: [`src/components/cli/EmbeddedTerminal.tsx`](src/components/cli/EmbeddedTerminal.tsx)

**Purpose:**
- Wrapper around Terminal component for use within page layout
- No minimize/maximize controls
- Fixed height or responsive sizing
- Agent-specific styling

#### 5.2 Modify Existing Components

**`AgentCard.tsx`** - Add `onClick` navigation to agent page
**`AgentPortrait.tsx`** - No changes needed
**`CLI.tsx`** - Keep for potential future use, but remove from Layout

### Phase 6: Cleanup

#### 6.1 Files to Remove or Deprecate
- [`src/screens/QuestScreen.tsx`](src/screens/QuestScreen.tsx) - Functionality moved inline
- [`src/screens/PartyScreen.tsx`](src/screens/PartyScreen.tsx) - Merged with home

#### 6.2 Update Imports
- Remove unused imports from index files
- Update any remaining references to removed routes

## File Change Summary

| File | Action | Description |
|------|--------|-------------|
| `src/screens/AgentScreen.tsx` | **Create** | New agent page with terminal + quests |
| `src/components/quest/InlineQuestCard.tsx` | **Create** | Expandable quest card component |
| `src/components/quest/index.ts` | **Create** | Export new quest components |
| `src/components/cli/EmbeddedTerminal.tsx` | **Create** | Terminal wrapper for page embedding |
| `src/screens/HubScreen.tsx` | **Modify** | Party-centric home page |
| `src/App.tsx` | **Modify** | Update routes |
| `src/components/layout/Layout.tsx` | **Modify** | Remove global CLI |
| `src/components/layout/Sidebar.tsx` | **Modify** | Simplify navigation |
| `src/stores/cliStore.ts` | **Modify** | Remove persistence |
| `src/screens/QuestScreen.tsx` | **Remove** | Functionality moved |
| `src/screens/PartyScreen.tsx` | **Remove** | Merged with home |
| `src/screens/index.ts` | **Modify** | Update exports |

## Technical Considerations

### Session Preservation
- Zustand store keeps sessions in memory
- Each agent has a separate session object in `sessions` map
- Navigating away and back to an agent restores their terminal state
- Page refresh clears all sessions (desired behavior)

### Terminal Integration
- The [`Terminal.tsx`](src/components/cli/Terminal.tsx:26) component is already self-contained
- It accepts `activeAgent`, `messages`, connection state, and callbacks
- Can be embedded directly without the CLI wrapper

### Quest Verification
- The verification logic in [`QuestScreen.tsx`](src/screens/QuestScreen.tsx:102) calls `/api/verify`
- This can be extracted into a hook or moved to the inline quest component
- Verification log UI can be shown inline within the expanded quest card

### Responsive Design
- Mobile: Stack terminal above quests
- Desktop: Side-by-side layout
- Terminal should have minimum height constraint

## Testing Checklist

- [ ] Navigate from home to agent page
- [ ] Terminal loads with correct agent context
- [ ] Switch between agents preserves each sessions history
- [ ] Expand/collapse quests inline
- [ ] Complete quest verification inline
- [ ] Quest completion updates UI correctly
- [ ] Agent unlocks work correctly
- [ ] Page refresh clears terminal sessions
- [ ] Sidebar navigation works
- [ ] Mobile responsive layout works
