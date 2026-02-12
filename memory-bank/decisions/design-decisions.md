# Design Decisions

This document tracks architectural and design decisions for the Storm the Keep project.

---

## UI/UX Architecture

### Party-Centric Navigation (2024-02-03)

**Decision:** Make party members (agents) the primary entry points for the application, replacing the quest board as the main hub.

**Rationale:**
- Party members are the core interaction mechanism - users work with specific agents
- Combining an agent's terminal with their quests creates a cohesive workflow
- Reduces navigation complexity by eliminating separate Quest Board and Party pages
- Each agent becomes a "workspace" with their own persistent conversation

**Implementation:**
- Home page (`/`) shows party members as clickable cards
- Agent page (`/agent/:agentId`) contains:
  - Embedded terminal (agent-specific)
  - Agent's quests with inline expansion/verification
- Quest details expand inline rather than navigating to separate page
- Sessions persist in-memory only (not across browser refreshes)

**Affected Components:**
- `HubScreen.tsx` - Now party-centric
- `Layout.tsx` - No global CLI panel
- `Sidebar.tsx` - Simplified navigation
- New `AgentScreen.tsx` - Agent workspace
- New `InlineQuestCard.tsx` - Expandable quest UI

---

## State Management

### CLI Session Persistence (2024-02-03)

**Decision:** CLI sessions persist in-memory only during a browser session, not across refreshes.

**Rationale:**
- Simplifies state management
- Conversations with AI agents are contextual to the current session
- Prevents stale conversation context
- Users can start fresh by refreshing the page

**Implementation:**
- Remove `persist` middleware from `cliStore.ts`
- Zustand store maintains sessions in memory
- Each agent has a separate session in the `sessions` map
- Navigating between agent pages preserves sessions until page refresh

### Progress Reset via DELETE Endpoint (2026-02-12)

**Decision:** Add a dedicated `DELETE /api/progress` endpoint to handle explicit progress resets, bypassing the POST safeguard that prevents accidental empty-state overwrites.

**Rationale:**
- The `POST /api/progress` endpoint has a server-side safeguard that blocks saves when incoming data has no meaningful progress but existing data does — designed to prevent startup race conditions (HMR, Vite loading before Express, etc.)
- This safeguard also silently blocked *intentional* resets from `resetProgress()`, because the reset state has `player.name=""`, `completed.length=0`, etc.
- The server returned `{ success: true, skipped: true }` but the frontend never checked the `skipped` field, thinking the save succeeded
- Result: progress file on disk retained old data, and on next page load, the old state was hydrated back — making resets non-functional

**Implementation:**
- `DELETE /api/progress` endpoint in `server/index.ts` — unconditionally writes `{}` to the progress file
- `src/stores/gameStore.ts` `resetProgress()` — fires `fetch('/api/progress', { method: 'DELETE' })` before resetting in-memory state
- `src/utils/serverStorage.ts` `removeItem()` — uses `DELETE` instead of `POST` with empty body

**Affected Files:**
- `server/index.ts` — New `DELETE /api/progress` endpoint
- `src/stores/gameStore.ts` — `resetProgress()` calls DELETE endpoint
- `src/utils/serverStorage.ts` — `removeItem()` uses DELETE method

### Quest Inference Fallback for Chat Verification (2026-02-12)

**Decision:** When `questState.current` is null, the server-side `resolveCurrentQuest()` infers the active quest by finding the first incomplete quest for the agent (sorted by `order`). Additionally, `completeObjective()` in the game store now sets `current` if it was null.

**Rationale:**
- `completeQuest()` sets `current` to `null` upon quest completion, but there's no automatic transition to the next quest
- Users can reach a state where they're chatting about a quest's topic but `current` is null — either because they never clicked "Start Quest", or because the previous quest's completion cleared it
- The chat verification flow (`resolveCurrentQuest` → `fetchQuestContext` → `fetchCurrentQuest`) requires `current` to be set, or else it returns null and verification never runs
- This was the root cause of chat-type objectives never completing: the `[QuestContext] No active quest for lorekeeper` log message

**Implementation:**
- `server/utils/questContext.ts` — New `inferActiveQuestForAgent()` function: when `current` is null, finds the first incomplete quest for the agent by filtering all quests for that agent, sorting by `order`, skipping completed ones, and returning the first with partial progress or the next in sequence
- `src/stores/gameStore.ts` — `completeObjective()` now uses `state.quests.current ?? questId` so that completing an objective also sets the quest as current if it wasn't already

**Affected Files:**
- `server/utils/questContext.ts` — Added `inferActiveQuestForAgent()`, modified `resolveCurrentQuest()` to use it as fallback
- `src/stores/gameStore.ts` — `completeObjective()` sets `current` when null

---

## Navigation Structure

### Simplified Navigation (2024-02-03)

**Decision:** Remove Quest Board and Party navigation links from sidebar.

**Rationale:**
- Quest Board functionality is now accessed through agent pages
- Party selection is now the home page
- Reduces cognitive load and redundant navigation options

**Kept Navigation:**
- Home (party selection)
- Settings
- Party member quick-select in sidebar (navigates to agent pages)

---

## Component Architecture

### Embedded vs Global Terminal (2024-02-03)

**Decision:** Terminal is embedded within agent pages rather than as a global panel at the bottom of all pages.

**Rationale:**
- Each terminal is contextually relevant to the current agent
- No need for terminal access on non-agent pages
- Cleaner page layouts without reserved bottom space
- Terminal size can be more flexible within page layout

**Implementation:**
- `EmbeddedTerminal.tsx` wrapper for page integration
- Reuses existing `Terminal.tsx` component
- No minimize/maximize controls (part of page flow)
- Responsive sizing with minimum height constraints

---

## Visual Theme

### Arcane Blue Color Theme (2026-02-03)

**Decision:** Replace the golden/amber accent color palette with an arcane blue theme.

**Rationale:**
- Creates a more mystical, wizard-like atmosphere fitting the "arcane programmer" concept
- Blue tones evoke technology and magic together
- Differentiates from common fantasy gold themes
- Provides better contrast with the dark stone backgrounds

**Color Palette:**
- Primary accent: `arcane-500` (#3b82f6) - Bright arcane blue
- Light accents: `arcane-400` (#59a3ff) - For highlights and hover states
- Dark accents: `arcane-700` (#1d4ed8) - For borders and shadows
- Glow effects use rgba(59, 130, 246, 0.3-0.6)

**Affected Files:**
- `tailwind.config.js` - Replaced `gold` palette with `arcane` palette
- `src/index.css` - Updated CSS variables, animations, and utility classes
- All component files using `gold-*`, `amber-*`, `yellow-*`, `orange-*` classes
- Button classes renamed from `fantasy-button-gold` to `fantasy-button-arcane`

---

## Terminal/Chat Interface

### Chat-Style Terminal UI (2026-02-05)

**Decision:** Transform the terminal-style CLI interface into a rich chat experience while preserving all backend terminal functionality.

**Rationale:**
- Chat interfaces are more familiar and intuitive for users
- Rich markdown/HTML rendering allows for better formatted tables, code blocks, and lists
- Text input with submit button is more approachable than command-line prompt
- Resizable message area gives users control over their workspace

**Key Points:**
- Backend modes (ACP and PTY) remain unchanged - this is frontend-only
- PTY mode continues to use xterm.js terminal
- ACP mode uses new chat-style components with HTML rendering
- Maintain scroll position when resizing message area
- Keep typewriter animation for agent responses

**New Components:**
- `ChatTerminal.tsx` - Main chat container with message area and input
- `ChatMessage.tsx` - Individual message renderer with HTML/markdown support
- `ChatInput.tsx` - Text input with submit button, history support
- `markdownToHtml.ts` - Converts markdown to HTML for rich rendering

**Affected Files:**
- `src/components/cli/CLI.tsx` - Conditionally renders ChatTerminal for ACP mode
- `src/components/cli/EmbeddedTerminal.tsx` - Conditionally renders ChatTerminal for ACP mode
- `src/components/cli/index.ts` - Exports new components

**Plan Document:** `research/chat-ui-transformation.md`

---

## Agent Permissions

### Blacksmith PR-Related File Write Exception (2026-02-05)

**Decision:** Allow the blacksmith agent to perform `file_write` operations specifically when the action is related to creating a Pull Request in Azure DevOps (ADO).

**Rationale:**
- The blacksmith's core role is forging Pull Requests, not writing code
- Creating a PR in ADO requires file_write permission (for PR description files or similar)
- Without this exception, the blacksmith cannot complete their primary function
- The exception is narrowly scoped to PR-related actions only

**Implementation:**
- Added `isPRRelatedAction()` helper method to detect PR-related operations
- Modified `isPermissionAllowed()` to accept description context
- For blacksmith + file_write: check if action contains PR-related keywords
- Keywords: "pull request", "pr", "ado", "azure devops", "azdo", "create pr", etc.
- Logs when the blacksmith exception is triggered for debugging

**Affected Files:**
- `server/services/copilotBridge.ts` - Added exception logic in `isPermissionAllowed()`

**Note:** The blacksmith still cannot write arbitrary code files - only PR-related files.

### MCP/Unknown Tool Passthrough for Read-Only Agents (2026-02-12)

**Decision:** Allow `mcp_tool` and `unknown` permission types through to the user permission dialog for all agents, instead of auto-denying them for agents without `canEditCode`/`canRunCommands`.

**Rationale:**
- Copilot CLI tools like `search_files`, `list_directory`, and `grep` are functionally read-only but arrive via the ACP SDK with `toolCall.kind` values that don't map to the `'read'` kind
- These get classified as `unknown` or `mcp_tool` in `formatPermissionDescription()`
- Previously, `isPermissionAllowed()` blanket-denied these for agents with `canEditCode: false` and `canRunCommands: false` (e.g., LoreKeeper)
- The auto-denial returned `{ outcome: 'cancelled' }` to the ACP SDK, which Copilot interpreted as "user cancelled the operation" — aborting the entire response
- This made LoreKeeper unable to answer questions about specific files ("Can you tell me about copilotBridge.ts?"), even though the underlying tools were read-only
- The fix lets these tool calls reach the PermissionDialog so the user can approve or deny them, matching the existing behavior for agents with editing capabilities

**Implementation:**
- `isPermissionAllowed()` now returns `true` for `mcp_tool` and `unknown` permission types regardless of agent permissions
- The PermissionDialog still appears, giving the user control over what tools execute
- `file_write` and `shell_command` are still auto-denied for restricted agents (no change)

**Affected Files:**
- `server/services/copilotBridge.ts` — Changed `mcp_tool`/`unknown` case in `isPermissionAllowed()`

### Remove Installation Prompt Listener After ACP Handshake (2026-02-12)

**Decision:** Remove the `stdoutListener` (which detects "Install GitHub Copilot CLI" / "Cannot find GitHub Copilot CLI" text on stdout) immediately after the ACP connection handshake succeeds.

**Rationale:**
- `initializeACPConnection()` attaches a listener to `copilotProcess.stdout` that watches for installation prompt strings to detect when Copilot CLI is not installed
- This listener shares the same stdout stream that the ACP protocol uses for JSON-RPC communication
- When Copilot reads a file whose contents happen to contain the sentinel strings (e.g., `copilotBridge.ts` itself, which has the strings `'Install GitHub Copilot CLI'` and `'Cannot find GitHub Copilot CLI'` in its source code), the listener falsely triggers
- The false trigger calls `copilotProcess.kill()`, terminating the ACP session mid-conversation
- Copilot sends a final `agent_message_chunk` with `"Info: Operation cancelled by user"` before the process exits
- This was the **primary cause** of the "operation cancelled by user" error when asking the LoreKeeper about files — particularly this file itself

**Implementation:**
- After `connection.initialize()` and `connection.newSession()` succeed, call `copilotProcess.stdout.removeListener('data', stdoutListener)` to detach the listener
- The listener remains active only during the initial startup phase when it's actually useful
- If the ACP handshake fails (catch block), the listener is irrelevant since the process is killed anyway

**Affected Files:**
- `server/services/copilotBridge.ts` — Added `removeListener` call after successful ACP session creation in `initializeACPConnection()`

---

## Telemetry

### Frontend Telemetry SDK & Consent Model (2026-02-10)

**Decision:** Use `@microsoft/applicationinsights-web` (browser SDK) for frontend telemetry, and require explicit user consent before initializing.

**Rationale:**
- The `applicationinsights` npm package is Node.js-only and crashes in the browser (uses `util.promisify`, `fs`, etc.)
- The browser SDK (`@microsoft/applicationinsights-web`) is purpose-built for client-side telemetry
- CDN config sync is disabled (`blkCdnCfg: true`) to prevent `ERR_NAME_NOT_RESOLVED` errors in dev/offline environments
- Telemetry must not start until the user explicitly accepts via the privacy banner (GDPR/consent compliance)

**Implementation:**
- `src/services/telemetry.ts` uses `ApplicationInsights` from `@microsoft/applicationinsights-web`
- `server/services/telemetry.ts` continues to use `applicationinsights` (Node.js SDK) — server-side only
- `checkConsent()` requires `consent === 'true'` (explicit acceptance); `null` means no consent given
- `initializeFromConfig()` includes retry logic (3 retries, 2s apart) for cases where the backend server hasn't started yet
- Connection string is loaded from `config.json` via `/api/config` endpoint (`stkTelemetry` field)

**Consent Flow:**
1. First-time user: No telemetry (consent not given), privacy banner shows
2. User clicks Accept: `telemetry.enable()` → initializes SDK and starts collecting
3. Returning user with prior consent: SDK initializes automatically on page load

**Affected Files:**
- `src/services/telemetry.ts` - Browser SDK integration
- `src/components/privacy/PrivacyBanner.tsx` - Consent UI (unchanged)
- `server/services/telemetry.ts` - Node.js SDK (unchanged)

---

## Theming System

### Multi-Theme Architecture (2026-02-10)

**Decision:** Implement a comprehensive CSS custom property-based theming system that supports multiple visual themes, hot-swappable at runtime without code changes.

**Rationale:**
- Multiple themes increase appeal across diverse user preferences
- CSS custom properties enable dynamic theming without rebuilds
- Backward-compatible aliases (`arcane`, `royal`, `stone`, `parchment`) keep all existing components working
- React Context + localStorage provides seamless persistence and config integration
- Theme-specific agent names/titles add immersive personality per theme

**Architecture:**
- `Theme` interface defines colors (with `ColorScale` for 10 shades), fonts, effects, assets, agents, and UI overrides
- `ThemeProvider` wraps the app, applying CSS custom properties to `:root` via `applyThemeToDOM()`
- Tailwind config maps color utilities (`arcane-*`, `royal-*`, `stone-*`, `parchment-*`) to `var(--color-*)` properties
- Theme selection persisted to `localStorage` key `stk-user-theme`
- Config-level theme settings via `ThemeConfigSettings` in `config.json`

**Available Themes:**
1. **Arcane RPG** (`arcane-rpg`) — Default. Medieval fantasy, blue arcane accents, MedievalSharp font.
2. **Cyberpunk** (`cyberpunk`) — Neon pink/cyan, dark backgrounds, Orbitron font, scanline/glitch effects.
3. **Halo** (`halo`) — Military sci-fi green, UNSC HUD-style, Eurostile font, shield-pulse effects.
4. **Final Fantasy** (`final-fantasy`) — Crystal blue/pink, JRPG aesthetic, Cinzel font, sparkle/magic effects.

**Implementation:**
- `src/types/theme.ts` — TypeScript interfaces for the theme system
- `src/themes/` — Theme definition files (one per theme) + registry index
- `src/contexts/ThemeContext.tsx` — React context provider, DOM application logic
- `src/hooks/useTheme.ts` — Convenience hook re-exporting context
- `tailwind.config.js` — Colors/fonts mapped to CSS custom properties
- `src/index.css` — CSS custom property defaults + theme-specific animations
- `src/App.tsx` — Wraps app content with `ThemeProvider`
- `src/screens/SettingsScreen.tsx` — Theme switcher UI with color previews

**Plan Document:** `research/themes-implementation-plan.md`

---

## Settings & Preferences

### Settings Screen Layout & Animation Toggle (2026-02-10)

**Decision:** Restructure the Settings screen panel order, remove the sounds toggle, combine Player and Repository info, and make the animations toggle actually functional.

**Rationale:**
- The sounds toggle was non-functional (no sounds are implemented) and misleading
- Player Info and Repository Info are closely related contextual information and work better combined
- Feedback should be the first thing users see to encourage engagement
- The animations toggle existed in state but was never wired to framer-motion

**Settings Panel Order:**
1. Feedback — encourage user input
2. Preferences — animations toggle (sounds removed)
3. Player & Repository Info — combined into one panel
4. Danger Zone — destructive actions last

**Animation Toggle Implementation:**
- Uses framer-motion's `MotionConfig` component at the `App.tsx` level
- When animations are disabled: `transition={{ duration: 0 }}` makes all motion instant
- When animations are enabled: `transition={undefined}` lets components use their own defaults
- Wraps both the main layout and the intro screen

**Affected Files:**
- `src/App.tsx` - Added `MotionConfig` wrapper
- `src/screens/SettingsScreen.tsx` - Restructured panels, removed sounds toggle

---

## Quest System

### Chat Verification Type (2026-02-11)

**Decision:** Add a `chat` verification type that auto-completes quest objectives when the player discusses a specific topic with an agent during conversation. Uses **LLM-based analysis** (not regex) to evaluate whether objectives were met.

**Rationale:**
- Some learning objectives are best verified through conversation rather than file/command checks
- Encourages players to engage with agents on specific topics as part of the quest flow
- Provides a lightweight, non-intrusive way to track conversational milestones
- Complements existing verification types (`manual`, `file`, `command`, `git`, `env`, `composite`)

**How It Works:**
- Each objective can specify `type: 'chat'` with a `ChatVerifyConfig` in the quest JSON
- The config includes a `topicPattern` for reference (used as hint text, not as regex)
- After the agent finishes responding, a **separate LLM prompt** asks the model to evaluate whether any pending chat objectives were completed
- This verification prompt does **NOT** appear in the chat log — it's an internal check
- The LLM is instructed to reject attempts where the player asked the agent to "complete the quest for them"
- A status indicator ("Checking for quest completion...") appears near the connection badge in the chat UI
- User input is **not blocked** during verification — messages are queued on the server and processed after verification completes

**Smart Skip Logic:**
- If the quest has **no chat-type objectives**, verification is skipped entirely
- If **all chat objectives** are already completed, verification is skipped
- Only pending (incomplete) chat objectives are sent for evaluation

**Configuration Example:**
```json
{
  "type": "chat",
  "config": {
    "topicPattern": "git\\s+branch|branching\\s+strategy",
    "matchAgentResponse": false,
    "caseInsensitive": true
  }
}
```

**Affected Files:**
- `src/types/quest.ts` — Added `'chat'` to `VerificationType`, added `ChatVerifyConfig` interface, added to `VerificationConfigUnion`
- `server/types/quest.ts` — Added `'chat'` to `VerificationType`
- `server/utils/chatVerifier.ts` — LLM-based chat verification logic (prompt builder + response parser)
- `server/services/copilotBridge.ts` — Added `sendVerificationPrompt()` method for silent LLM calls
- `server/routes/verify.ts` — Integrated chat verification into verify route
- `server/utils/questContext.ts` — Quest context utilities for chat verification
- `server/websocket.ts` — Triggers LLM verification after responses, handles message queuing
- `src/stores/cliStore.ts` — Added `isVerifyingQuest` state
- `src/hooks/useCLI.ts` — Handles `quest-verification-start/end` and `input-queued` WebSocket events
- `src/components/cli/ChatTerminal.tsx` — Shows verification status indicator
- `src/components/cli/CLI.tsx` — Passes `isVerifyingQuest` prop
- `src/components/cli/EmbeddedTerminal.tsx` — Passes `isVerifyingQuest` prop

**Quest Files Updated to Use Chat Verification:**
- `example-config/quests/lorekeeper/01-welcome.json` — `obj-readme` and `obj-structure` changed from `manual` to `chat` type with `matchAgentResponse: true`
- `example-config/quests/lorekeeper/02-research.json` — `obj-ask-question` changed from `manual` to `chat` type (user must ask an explanatory question)
- `example-config/quests/lorekeeper/03-rpi-mastery.json` — `obj-plan` and `obj-reflect` changed from `manual` to `chat` type (user must discuss planning and R.P.I. process)
- `example-config/quests/blacksmith/01-setup.json` — Added new `obj-meet-blacksmith` objective with `chat` type (user introduces themselves to the Blacksmith)

### Disable Quest Completion Pop-Up Dialog (2026-02-12)

**Decision:** Remove the "Quest Complete!" pop-up dialog that appeared after every quest completion. The agent-unlock dialog remains.

**Rationale:**
- The quest completion dialog (`openDialog({ type: 'quest', ... })`) competed with the agent-unlock dialog (`openDialog({ type: 'agent', ... })`) when a quest completion also triggered an agent unlock
- Only one dialog can be visible at a time; the quest completion dialog would overwrite or race with the agent-unlock dialog
- The verification log panel already shows "All checks passed! Quest complete." inline, making the pop-up redundant
- Removing the pop-up eliminates the competing-modal issue without losing user feedback

**Affected Files:**
- `src/hooks/useQuest.ts` — Removed `openDialog()` call from `completeQuest()` callback (lines 168-180)

### Non-Sequential Quest Selection & Active Quest Tracking (2026-02-12)

**Decision:** Players can select quests in any order within an unlocked agent. The Quest Log sidebar tracks the active quest using `questState.current` from the game store, and shows a "Select your first quest!" prompt when no quest has been started. Only one quest can be active at a time — switching to a new quest resets the previous quest's progress as if it had never been started.

**Rationale:**
- Sequential quest enforcement was unnecessarily restrictive — players should explore quests in their preferred order
- The Quest Log sidebar was incorrectly showing the first available uncompleted quest as "active" regardless of which quest the player actually started/selected
- When no quest was started for an agent, the sidebar misleadingly showed the first quest as active
- Only one quest should be in progress at a time; switching quests resets the previous one to prevent stale partial progress

**Implementation:**
- `QuestSidebar.tsx` — Active quest is now determined by `questState.current` matching one of the agent's quests, not by finding the first available uncompleted quest
- `QuestSidebar.tsx` — When no quest has been started for the agent (`questState.progress` has no entries for any of the agent's quests), shows "Select your first quest!" with `animate-pulse-glow` animation
- `QuestDetailPanel.tsx` — Status display now shows "⚡ Active" for the current quest
- `gameStore.ts` — `startQuest()` and `setCurrentQuest()` now delete the previous active quest's progress entry (if not completed) before setting the new current quest
- Agent unlock threshold set at 75% of previous agent's quests completed

**Affected Files:**
- `src/components/quest/QuestSidebar.tsx` — Active quest logic, pulse-glow prompt
- `src/components/quest/QuestDetailPanel.tsx` — Status display
- `src/stores/gameStore.ts` — `startQuest()` and `setCurrentQuest()` reset previous quest progress
- `src/hooks/useQuest.ts` — `isQuestAvailable()` no longer enforces sequential order
