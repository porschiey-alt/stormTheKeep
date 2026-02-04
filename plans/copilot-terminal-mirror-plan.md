# Copilot Terminal Mirror - Full CLI Experience Plan

## Overview

This plan describes how to transform the current terminal integration from a limited chat-only experience to a **full Copilot CLI mirror** that supports:

1. **Permission prompts** - User approval for shell commands, file access, etc.
2. **All Copilot commands** - Pass-through for `/plugins`, `/mcp`, `/context`, `/alias`, etc.
3. **Shell command execution** - Run commands with user approval

The goal is for the in-browser terminal to behave identically to running `copilot` directly in a command prompt.

---

## Current State Analysis

### What Works
- ACP connection via `copilot --acp --stdio`
- Streaming text responses from Copilot
- Session management per agent
- Basic built-in commands (`/help`, `/switch`, `/clear`)

### What's Broken/Missing

1. **Permission requests are cancelled** - In [`copilotBridge.ts:149-151`](../server/services/copilotBridge.ts:149):
   ```typescript
   async requestPermission(_params) {
     // Cancel tool calls - we don't need them for simple chat
     return { outcome: { outcome: 'cancelled' } };
   }
   ```
   This blocks ALL tool execution including shell commands.

2. **No pass-through for Copilot commands** - The server intercepts `/` commands and handles them with built-in logic instead of passing to Copilot.

3. **No permission UI** - Frontend has no way to display permission requests to users or capture their approval/denial.

4. **No tool result streaming** - ACP can stream tool outputs, but we're not capturing them.

---

## Architecture

### Data Flow - Permission Request

```mermaid
sequenceDiagram
    participant User
    participant Terminal as Terminal UI
    participant WS as WebSocket
    participant Bridge as CopilotBridge
    participant ACP as Copilot ACP
    
    User->>Terminal: Types: explain this file
    Terminal->>WS: input message
    WS->>Bridge: sendMessage
    Bridge->>ACP: prompt
    ACP->>Bridge: requestPermission - read file
    Bridge->>WS: permission-request event
    WS->>Terminal: permission-request message
    Terminal->>User: Shows permission dialog
    User->>Terminal: Clicks Allow
    Terminal->>WS: permission-response - approved
    WS->>Bridge: resolvePermission
    Bridge->>ACP: return approved outcome
    ACP->>Bridge: sessionUpdate with result
    Bridge->>WS: output chunks
    WS->>Terminal: streaming response
```

### Data Flow - Copilot Slash Commands

```mermaid
sequenceDiagram
    participant User
    participant Terminal as Terminal UI
    participant WS as WebSocket
    participant Bridge as CopilotBridge
    participant ACP as Copilot ACP
    
    User->>Terminal: Types: /plugins add filesystem
    Terminal->>WS: input message - raw passthrough
    WS->>Bridge: sendMessage - no interception
    Bridge->>ACP: prompt with /plugins add
    ACP->>Bridge: sessionUpdate with plugin response
    Bridge->>WS: output chunks
    WS->>Terminal: Shows Copilot response
```

---

## Implementation Plan

### Phase 1: Permission System Backend

**File: [`server/services/copilotBridge.ts`](../server/services/copilotBridge.ts)**

1. **Add pending permission tracking**
   ```typescript
   interface PendingPermission {
     id: string;
     agentId: AgentId;
     params: acp.RequestPermissionParams;
     resolve: (result: acp.RequestPermissionResult) => void;
     timestamp: Date;
   }
   
   private pendingPermissions: Map<string, PendingPermission> = new Map();
   ```

2. **Modify requestPermission handler** to emit events instead of auto-cancelling:
   ```typescript
   async requestPermission(params: acp.RequestPermissionParams) {
     const permissionId = crypto.randomUUID();
     
     // Emit permission request to frontend via EventEmitter
     this.emit('permission-request', {
       id: permissionId,
       agentId: session.agentId,
       permission: params.permission,
       // Include human-readable description
       description: formatPermissionDescription(params),
     });
     
     // Return a promise that will be resolved when user responds
     return new Promise((resolve) => {
       this.pendingPermissions.set(permissionId, {
         id: permissionId,
         agentId: session.agentId,
         params,
         resolve,
         timestamp: new Date(),
       });
     });
   }
   ```

3. **Add permission resolution method**:
   ```typescript
   resolvePermission(permissionId: string, outcome: 'approved' | 'denied' | 'cancelled'): void {
     const pending = this.pendingPermissions.get(permissionId);
     if (pending) {
       pending.resolve({ outcome: { outcome } });
       this.pendingPermissions.delete(permissionId);
     }
   }
   ```

### Phase 2: Permission System WebSocket

**File: [`server/websocket.ts`](../server/websocket.ts)**

1. **Subscribe to permission events**:
   ```typescript
   copilotBridge.on('permission-request', (request) => {
     sendMessage(ws, 'permission-request', request);
   });
   ```

2. **Handle permission responses**:
   ```typescript
   case 'permission-response': {
     const { permissionId, outcome } = message.payload;
     copilotBridge.resolvePermission(permissionId, outcome);
     break;
   }
   ```

### Phase 3: Permission UI Frontend

**New File: `src/components/cli/PermissionDialog.tsx`**

```typescript
interface PermissionDialogProps {
  isOpen: boolean;
  permission: PermissionRequest;
  onAllow: () => void;
  onDeny: () => void;
  onCancel: () => void;
}

export function PermissionDialog({ 
  isOpen, 
  permission, 
  onAllow, 
  onDeny, 
  onCancel 
}: PermissionDialogProps) {
  return (
    <Dialog open={isOpen}>
      <DialogContent className="fantasy-theme">
        <DialogHeader>
          <DialogTitle>⚔️ Permission Required</DialogTitle>
        </DialogHeader>
        
        <div className="permission-details">
          <p className="permission-type">{permission.type}</p>
          <p className="permission-description">{permission.description}</p>
          
          {permission.command && (
            <pre className="command-preview">
              {permission.command}
            </pre>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="destructive" onClick={onDeny}>
            🛡️ Deny
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="default" onClick={onAllow}>
            ⚡ Allow
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

**Update: `src/hooks/useCLI.ts`**

1. Add permission state:
   ```typescript
   const [pendingPermission, setPendingPermission] = useState<PermissionRequest | null>(null);
   ```

2. Handle permission-request messages:
   ```typescript
   case 'permission-request': {
     setPendingPermission(message.payload);
     break;
   }
   ```

3. Add permission response methods:
   ```typescript
   const respondToPermission = useCallback((outcome: 'approved' | 'denied' | 'cancelled') => {
     if (pendingPermission && sharedWs?.readyState === WebSocket.OPEN) {
       sharedWs.send(JSON.stringify({
         type: 'permission-response',
         payload: { 
           permissionId: pendingPermission.id, 
           outcome 
         },
       }));
       setPendingPermission(null);
     }
   }, [pendingPermission]);
   ```

### Phase 4: Remove Command Interception

**File: [`server/websocket.ts`](../server/websocket.ts)**

Change the command parsing logic to only intercept Storm-the-Keep specific commands:

```typescript
// ONLY intercept our custom commands
const STORM_COMMANDS = ['quest', 'hint', 'verify', 'switch', 'history'];

function parseCommand(input: string) {
  const trimmed = input.trim();
  
  if (trimmed.startsWith('/')) {
    const parts = trimmed.slice(1).split(/\s+/);
    const command = parts[0].toLowerCase();
    
    // Only intercept our commands, pass everything else to Copilot
    if (STORM_COMMANDS.includes(command)) {
      return { type: 'builtin', command, args: parts.slice(1) };
    }
  }
  
  // ALL other input goes directly to Copilot - including /plugins, /mcp, etc.
  return { type: 'passthrough', content: trimmed };
}
```

### Phase 5: Enhanced Session Updates

**File: [`server/services/copilotBridge.ts`](../server/services/copilotBridge.ts)**

Expand the `sessionUpdate` handler to capture more event types:

```typescript
async sessionUpdate(params: acp.SessionUpdateParams) {
  const update = params.update;

  switch (update.sessionUpdate) {
    case 'agent_message_chunk':
      if (update.content.type === 'text') {
        onChunkCallback?.(update.content.text);
      }
      break;
      
    case 'tool_call_start':
      // Notify UI that a tool is being invoked
      this.emit('tool-start', {
        agentId: session.agentId,
        tool: update.toolName,
      });
      break;
      
    case 'tool_call_output':
      // Stream tool output to terminal
      if (update.output) {
        onChunkCallback?.(`\n[Tool Output]\n${update.output}\n`);
      }
      break;
      
    case 'tool_call_end':
      this.emit('tool-end', {
        agentId: session.agentId,
        tool: update.toolName,
        success: update.success,
      });
      break;
  }
}
```

---

## Type Definitions

**File: `src/types/cli.ts`** - Add new types:

```typescript
// Permission request from Copilot
export interface PermissionRequest {
  id: string;
  agentId: AgentId;
  type: 'shell_command' | 'file_read' | 'file_write' | 'mcp_tool' | 'unknown';
  description: string;
  command?: string;
  path?: string;
  timestamp: Date;
}

// Permission response from user
export interface PermissionResponse {
  permissionId: string;
  outcome: 'approved' | 'denied' | 'cancelled';
}

// Tool execution events
export interface ToolEvent {
  agentId: AgentId;
  tool: string;
  status: 'start' | 'output' | 'end';
  output?: string;
  success?: boolean;
}

// Enhanced WebSocket message types
export type WSMessageType = 
  | 'connect'
  | 'disconnect'
  | 'input'
  | 'output'
  | 'switch-agent'
  | 'command'
  | 'error'
  | 'agent-definitions'
  | 'permission-request'    // NEW
  | 'permission-response'   // NEW
  | 'tool-event';           // NEW
```

---

## UI/UX Considerations

### Permission Dialog Design

The permission dialog should be:
- **Non-blocking visually** - Appears as an overlay but doesn't cover the terminal
- **Clear about risk** - Show exactly what command will run
- **Keyboard accessible** - Allow `Y` for allow, `N` for deny, `Esc` for cancel
- **Fantasy themed** - Match the Storm the Keep aesthetic

Example permission prompt:
```
╔═══════════════════════════════════════════╗
║  ⚔️  Permission Requested                 ║
╠═══════════════════════════════════════════╣
║  Copilot wants to run a shell command:    ║
║                                           ║
║  $ git status                             ║
║                                           ║
║  [🛡️ Deny]  [Cancel]  [⚡ Allow]          ║
╚═══════════════════════════════════════════╝
```

### Terminal Output Formatting

When tools execute, show clear visual separation:
```
📚 Lorekeeper > What files are in this directory?

⚡ Running: ls -la
---
total 48
drwxr-xr-x  12 user  staff   384 Feb  3 10:00 .
drwxr-xr-x   4 user  staff   128 Feb  3 09:00 ..
-rw-r--r--   1 user  staff  1234 Feb  3 10:00 package.json
---

Based on the directory listing, you have a Node.js project with...
```

---

## Security Considerations

1. **No auto-approval** - Every permission request MUST require user interaction
2. **Session isolation** - Each agent's permissions don't carry over
3. **Timeout on pending permissions** - Auto-cancel after 60 seconds
4. **Audit logging** - Log all approved commands for debugging
5. **Path restrictions** - Consider limiting file access to workspace directory

---

## Migration Notes

### Breaking Changes
- `/help` will show different content (Storm-specific commands only)
- Copilot's native `/help` will be accessible for its commands

### Backward Compatibility
- Existing chat functionality continues to work
- Agent switching via `/switch` still works
- Quest integration commands unchanged

---

## Testing Plan

1. **Permission flow tests**
   - Request appears in UI
   - Allow results in command execution
   - Deny blocks execution
   - Cancel aborts the request
   - Timeout auto-cancels

2. **Command pass-through tests**
   - `/plugins list` shows Copilot's response
   - `/plugins add <name>` works
   - `/mcp` commands work
   - Unknown commands get Copilot's error response

3. **Shell execution tests**
   - Simple commands (`ls`, `pwd`) execute
   - Commands with arguments work
   - Long-running commands stream output
   - Ctrl+C cancels pending operations

---

## Implementation Order

1. **Backend permission system** (copilotBridge.ts)
2. **WebSocket permission routing** (websocket.ts)
3. **Frontend permission state** (useCLI.ts, cliStore.ts)
4. **Permission dialog component** (PermissionDialog.tsx)
5. **Remove command interception** (websocket.ts)
6. **Enhanced session updates** (copilotBridge.ts)
7. **Terminal output formatting** (Terminal.tsx)
8. **Testing and polish**

---

## Open Questions

1. **Remember permissions?** - Should we add "Always allow for this session" option?
2. **Command history** - Should approved commands be visible in a command history?
3. **MCP server management** - Should the UI show which MCP servers are connected?
