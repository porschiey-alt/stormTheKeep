# Chat UI Transformation Plan

## Overview

Transform the terminal-style CLI interface into a rich chat experience while preserving all backend terminal functionality (ACP and PTY modes). This is a **frontend-only change** that affects how messages are rendered, not how they're processed.

## Current Architecture

```mermaid
graph TB
    subgraph Backend - NO CHANGES
        PTY[PTY Manager]
        ACP[ACP Bridge]
        WS[WebSocket Server]
    end
    
    subgraph Frontend - Current
        CLI[CLI.tsx]
        ET[EmbeddedTerminal.tsx]
        TERM[Terminal.tsx - xterm]
        ANSI[markdownToAnsi.ts]
    end
    
    CLI --> TERM
    ET --> TERM
    TERM --> ANSI
    WS --> CLI
    WS --> ET
```

## Proposed Architecture

```mermaid
graph TB
    subgraph Backend - UNCHANGED
        PTY[PTY Manager]
        ACP[ACP Bridge]
        WS[WebSocket Server]
    end
    
    subgraph Frontend - New Components
        CLI[CLI.tsx]
        ET[EmbeddedTerminal.tsx]
        CHAT[ChatTerminal.tsx - NEW]
        TERM[Terminal.tsx - xterm - KEPT for PTY]
        MSG[ChatMessage.tsx - NEW]
        INPUT[ChatInput.tsx - NEW]
        HTML[markdownToHtml.ts - NEW]
    end
    
    CLI --> CHAT
    ET --> CHAT
    CHAT --> MSG
    CHAT --> INPUT
    MSG --> HTML
    WS --> CLI
    WS --> ET
```

## Key Design Decisions

### 1. Dual Rendering Strategy
- **ACP Mode**: Uses new `ChatTerminal` with rich HTML/markdown rendering
- **PTY Mode**: Continues using existing `Terminal.tsx` with xterm.js
- The mode switch happens at the `CLI.tsx` and `EmbeddedTerminal.tsx` level

### 2. New Components

#### ChatTerminal.tsx
Container that orchestrates the chat experience:
- Scrollable message area with rich markdown rendering
- Text input area with submit button
- Resizable via drag handle
- Maintains scroll position during resize

#### ChatMessage.tsx
Renders individual messages with:
- User messages: Right-aligned or marked with user indicator
- Agent messages: Left-aligned with agent emoji/name
- System messages: Centered or distinct styling
- Error messages: Red styling
- Full HTML/markdown support for tables, code blocks, lists, etc.

#### ChatInput.tsx
Text input component:
- Multiline textarea that grows with content
- Submit on Enter or click of Send button
- Shift+Enter for new line
- Command history with up/down arrows
- Disabled when processing or disconnected

#### markdownToHtml.ts
Converts markdown to HTML for rich rendering:
- Tables render as proper HTML tables
- Code blocks with syntax highlighting consideration
- Lists, blockquotes, links
- Inline formatting: bold, italic, strikethrough, code

### 3. Resizable Chat Area

The chat message area should be resizable by dragging:

```
┌─────────────────────────────────────────┐
│ Header: Agent name, status              │
├─────────────────────────────────────────┤
│                                         │
│   Message history                       │
│   - scrollable                          │
│   - maintains position on resize        │
│                                         │
├═════════════════════════════════════════┤  <- Drag handle
│ [ Type your message...        ] [Send]  │
└─────────────────────────────────────────┘
```

The drag handle should be between the message area and input area, allowing users to make the message history taller or shorter.

### 4. Animation Strategy

Keep the typewriter animation effect for agent responses:
- Messages arrive and characters appear progressively
- Use CSS animation or React state to reveal text
- Maintain same timing as current implementation

## Component Structure

```
src/components/cli/
├── CLI.tsx                 # Updated to conditionally render terminal types
├── EmbeddedTerminal.tsx    # Updated to conditionally render terminal types
├── Terminal.tsx            # UNCHANGED - kept for PTY mode
├── PermissionDialog.tsx    # UNCHANGED
├── ChatTerminal.tsx        # NEW - chat-style terminal for ACP mode
├── ChatMessage.tsx         # NEW - individual message rendering
├── ChatInput.tsx           # NEW - text input with submit
└── index.ts                # Updated exports

src/utils/
├── markdownToAnsi.ts       # KEPT - for PTY mode if needed
├── markdownToAnsi.test.ts  # KEPT
├── markdownToHtml.ts       # NEW - HTML rendering for chat mode
└── index.ts                # Updated exports
```

## Implementation Details

### ChatTerminal.tsx Interface

```typescript
interface ChatTerminalProps {
  activeAgent: AgentId | null;
  messages: Array<{ 
    id: string; 
    type: 'user' | 'agent' | 'system' | 'error'; 
    content: string; 
    timestamp: Date 
  }>;
  isConnected: boolean;
  isProcessing: boolean;
  currentThought?: string;
  onInput: (input: string) => void;
  onCancel: () => void;
  minHeight?: number;
  defaultHeight?: number;
}
```

### ChatMessage.tsx Interface

```typescript
interface ChatMessageProps {
  message: {
    id: string;
    type: 'user' | 'agent' | 'system' | 'error';
    content: string;
    timestamp: Date;
  };
  agentId: AgentId | null;
  isAnimating?: boolean;
  onAnimationComplete?: () => void;
}
```

### ChatInput.tsx Interface

```typescript
interface ChatInputProps {
  onSubmit: (input: string) => void;
  disabled?: boolean;
  placeholder?: string;
  agentName?: string;
}
```

### Resize Implementation

```typescript
// In ChatTerminal.tsx
const [messageAreaHeight, setMessageAreaHeight] = useState(defaultHeight);
const [isDragging, setIsDragging] = useState(false);
const scrollPositionRef = useRef<number>(0);

const handleDragStart = (e: React.MouseEvent) => {
  // Save current scroll position
  scrollPositionRef.current = messageAreaRef.current?.scrollTop || 0;
  setIsDragging(true);
  // ... drag logic
};

const handleDrag = (e: MouseEvent) => {
  // Update height based on mouse position
  // Restore scroll position after resize
};
```

## Styling Guidelines

Following the existing design system:
- Use `fantasy-panel` class for chat container
- Use `stone-*` background colors for dark theme
- Use `arcane-*` accent colors for highlights
- Use `parchment-*` text colors
- Maintain medieval/arcane aesthetic with `font-medieval` where appropriate

### Message Styling

| Message Type | Background         | Text Color         | Alignment |
|--------------|--------------------|--------------------|-----------|
| User         | stone-800          | parchment-200      | Right     |
| Agent        | stone-900/50       | parchment-300      | Left      |
| System       | arcane-900/30      | arcane-400         | Center    |
| Error        | red-900/30         | red-400            | Left      |

### Table Styling

Tables should render as proper HTML tables with:
- `border-collapse: collapse`
- Stone/arcane colored borders
- Header row in bold with slight background
- Alternating row colors optional

### Code Block Styling

- Dark background: `stone-950` or darker
- Rounded corners
- Language label in header
- Monospace font
- Optional: syntax highlighting with existing theme colors

## Migration Path

1. Create new components without removing existing ones
2. Add conditional rendering in `CLI.tsx` and `EmbeddedTerminal.tsx`
3. Test both modes work correctly
4. Consider feature flag if needed for gradual rollout

## Files to Create

1. `src/components/cli/ChatTerminal.tsx`
2. `src/components/cli/ChatMessage.tsx`
3. `src/components/cli/ChatInput.tsx`
4. `src/utils/markdownToHtml.ts`

## Files to Modify

1. `src/components/cli/CLI.tsx` - Use ChatTerminal for ACP mode
2. `src/components/cli/EmbeddedTerminal.tsx` - Use ChatTerminal for ACP mode
3. `src/components/cli/index.ts` - Export new components
4. `src/utils/index.ts` - Export new utility
5. `memory-bank/decisions/design-decisions.md` - Document this decision

## Testing Considerations

- Test message rendering for all markdown elements
- Test resize functionality maintains scroll position
- Test animation timing matches original
- Test PTY mode still works with xterm
- Test input submission via Enter key and button
- Test command history navigation
