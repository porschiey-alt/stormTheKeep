# Copilot CLI Context Sending Investigation

**Author:** Research Investigation  
**Date:** 2026-02-10  
**Status:** Draft

## Executive Summary

This document investigates the best approaches for sending contextual information (particularly quest context) to the Copilot CLI bridge before user prompts, and explores mechanisms for automatic quest completion through agent interactions.

### Key Findings

1. **Context Injection Method**: Prepending context to the user message in the `buildPromptWithContext` function is the most straightforward and reliable approach
2. **Quest Completion Detection**: Server-side monitoring of agent responses combined with client state updates provides the best automation path
3. **Implementation Complexity**: Low - leverages existing architecture with minimal new components

### Recommendations

- **Primary Approach**: Inject quest context into the system prompt section of each user message
- **Quest Completion**: Implement response analysis on the server side with event emission to the frontend
- **Timeline**: Can be implemented incrementally with low risk

---

## 1. Background

### 1.1 Current Architecture

Storm the Keep uses a multi-layered architecture for Copilot CLI integration:

```
┌─────────────────────────────────────────────────┐
│           Frontend (React + Zustand)            │
│  - cliStore.ts: CLI state management            │
│  - gameStore.ts: Quest & player state           │
└────────────────┬────────────────────────────────┘
                 │ WebSocket (bidirectional)
┌────────────────▼────────────────────────────────┐
│           Server (Express + WS)                 │
│  - websocket.ts: Connection handler             │
│  - copilotBridge.ts: ACP protocol bridge        │
└────────────────┬────────────────────────────────┘
                 │ ACP Protocol
┌────────────────▼────────────────────────────────┐
│          GitHub Copilot CLI                     │
│  - Process spawned per agent session            │
│  - Handles tools, permissions, streaming        │
└─────────────────────────────────────────────────┘
```

### 1.2 Quest System Overview

Quests in Storm the Keep:
- Are associated with specific agents (lorekeeper, blacksmith, etc.)
- Have objectives with verification requirements
- Track completion state in `gameStore`
- Provide XP rewards and unlock new agents/content

Current quest data structure:
```typescript
interface Quest {
  id: string;
  title: string;
  description: string;
  agent: AgentId;
  objectives: QuestObjective[];
  verification: VerificationConfig;
  completionMessage: string;
  xpReward: number;
}
```

### 1.3 Current Message Flow

When a user sends a message to an agent:

1. Frontend (`ChatInput.tsx`) → `useCLIStore().addMessage()`
2. WebSocket client sends `{type: 'input', payload: {agentId, content}}`
3. Server (`websocket.ts`) forwards to `copilotBridge.sendMessage()`
4. `copilotBridge` builds prompt using `buildPromptWithContext()`:
   - System prompt (agent definition)
   - Conversation history (last 6 turns)
   - Current user message
5. ACP connection sends prompt to Copilot CLI
6. Response streams back through the same path in reverse

---

## 2. Context Sending Approaches

### 2.1 Approach A: Dev Message / Hidden System Message (Recommended)

**Description**: Inject quest context into the prompt before the user's message, formatted as a "system context" section that the agent can reference but isn't part of the conversation history.

**Implementation Location**: `copilotBridge.ts` → `buildPromptWithContext()` function

**How It Works**:

```typescript
private buildPromptWithContext(session: ACPSession, message: string, questContext?: QuestContext): string {
  const contextLines: string[] = [
    '# System Context',
    session.systemPrompt,
    '',
  ];

  // ✨ NEW: Quest context injection
  if (questContext) {
    contextLines.push('## Current Quest Context');
    contextLines.push(`Quest: ${questContext.title}`);
    contextLines.push(`Status: ${questContext.status}`);
    contextLines.push(`Objectives:`);
    questContext.objectives.forEach(obj => {
      const status = obj.completed ? '✅' : '⬜';
      contextLines.push(`  ${status} ${obj.description}`);
    });
    contextLines.push('');
    
    if (questContext.hints && questContext.hints.length > 0) {
      contextLines.push('Available Hints:');
      questContext.hints.forEach((hint, i) => {
        contextLines.push(`  ${i + 1}. ${hint}`);
      });
      contextLines.push('');
    }
  }

  // Conversation history
  if (session.conversationHistory.length > 0) {
    contextLines.push('# Conversation History');
    // ... existing history code
  }

  contextLines.push('# Current Request');
  contextLines.push(`User: ${message}`);
  
  return contextLines.join('\n');
}
```

**Pros**:
- ✅ Simple implementation - extends existing function
- ✅ Context is fresh on every message (no staleness issues)
- ✅ Agent sees quest info naturally as part of system prompt
- ✅ No changes to ACP protocol or Copilot CLI needed
- ✅ Works with existing conversation history mechanism
- ✅ Easily testable and debuggable

**Cons**:
- ⚠️ Increases token count per message (but quest context is typically small ~100-300 tokens)
- ⚠️ Context must be retrieved on server side for every message
- ⚠️ Agent might ignore context if not trained to look for it (mitigated by clear formatting)

**Data Flow**:
```
Frontend (gameStore) → WebSocket message → Server retrieves quest state → 
Injects into prompt → Copilot processes with context → Response
```

**Example Output to Copilot**:
```markdown
# System Context
You are The Lorekeeper, a wise scholar who helps developers understand code...

## Current Quest Context
Quest: Welcome to the Keep
Status: In Progress
Objectives:
  ✅ Read the repository's README.md file
  ⬜ Explore the folder structure of the project

Available Hints:
  1. The README is usually in the root of the repository
  2. Use the file explorer or 'ls' command to view folders

# Conversation History
User: What is this repository about?
Assistant: This appears to be a learning platform...

# Current Request
User: I've read the README, what should I do next?
```

### 2.2 Approach B: Custom ACP Message Type

**Description**: Extend the ACP protocol to support a custom "context message" type that's sent before the user prompt.

**Implementation**: Would require changes to ACP client integration and potentially Copilot CLI handling.

**Pros**:
- ✅ Cleaner separation of context from user message
- ✅ Could support structured data better than text

**Cons**:
- ❌ Requires modification of ACP integration
- ❌ May not be supported by Copilot CLI without changes
- ❌ More complex implementation and testing
- ❌ Risk of breaking existing functionality
- ❌ Unknown behavior - ACP SDK may not handle custom types well

**Verdict**: **Not Recommended** - Too complex and risky for the benefit.

### 2.3 Approach C: Modified System Prompt per Message

**Description**: Dynamically update the `session.systemPrompt` to include quest context before each message.

**Pros**:
- ✅ Leverages existing system prompt mechanism

**Cons**:
- ❌ System prompt is meant to be static per session
- ❌ May confuse the agent with changing instructions
- ❌ Could cause context switching issues
- ❌ Violates the semantic meaning of "system prompt"

**Verdict**: **Not Recommended** - Misuses the system prompt concept.

### 2.4 Approach D: Persistent Context in Conversation History

**Description**: Add a synthetic "system" message to the conversation history at the start of each quest.

**Pros**:
- ✅ Context persists across messages

**Cons**:
- ❌ Pollutes conversation history
- ❌ Context becomes stale as quest progresses
- ❌ No good way to update without clearing history
- ❌ Increases token usage over time

**Verdict**: **Not Recommended** - Context staleness is a major issue.

---

## 3. Quest Completion Automation

### 3.1 Challenge: Detecting Completion from Chat

The core challenge: How do we know when an agent interaction has fulfilled a quest objective?

**Quest Types by Verification**:
1. **Manual Verification**: User clicks "Complete" button
2. **File Verification**: Check if file exists/contains content
3. **Command Verification**: Run command and check output/exit code
4. **Git Verification**: Check git state (branch, commits, etc.)

**Chat-Based Completion Opportunities**:
- Agent helps user create a file → file verification can be checked
- Agent guides user through git operations → git verification can run
- Agent explains a concept → manual verification may be appropriate
- Agent runs commands on user's behalf → command verification can be automated

### 3.2 Approach 1: Server-Side Response Analysis (Recommended)

**Description**: Analyze agent responses on the server to detect completion signals, then trigger verification checks automatically.

**Implementation Strategy**:

1. **Add Quest Context to copilotBridge**:
   ```typescript
   // In websocket.ts when handling 'input' message
   const questContext = await fetchQuestContext(agentId);
   await copilotBridge.sendMessage(
     agentId,
     message,
     onChunk,
     onComplete,
     onError,
     questContext  // ← NEW parameter
   );
   ```

2. **Monitor Agent Responses**:
   ```typescript
   // In copilotBridge.ts
   interface QuestContext {
     currentQuest: Quest | null;
     pendingObjectives: QuestObjective[];
   }

   // During response streaming, accumulate the full response
   let fullResponse = '';
   
   session.onChunkCallback = (chunk: string) => {
     fullResponse += chunk;
     onChunk(chunk);
   };
   
   // After response completes
   if (questContext?.currentQuest) {
     await checkQuestCompletion(
       questContext.currentQuest,
       message,
       fullResponse,
       agentId
     );
   }
   ```

3. **Smart Completion Detection**:
   ```typescript
   async function checkQuestCompletion(
     quest: Quest,
     userMessage: string,
     agentResponse: string,
     agentId: AgentId
   ): Promise<void> {
     // Check each incomplete objective
     for (const objective of quest.objectives) {
       if (isObjectiveComplete(objective.id)) continue;
       
       const signals = detectCompletionSignals(
         objective,
         userMessage,
         agentResponse
       );
       
       if (signals.shouldCheck) {
         // Run the actual verification
         const result = await verifyObjective(quest.id, objective.id);
         
         if (result.success) {
           // Emit event to frontend
           emitQuestEvent('objective-completed', {
             questId: quest.id,
             objectiveId: objective.id,
             message: result.message,
           });
         }
       }
     }
   }
   
   function detectCompletionSignals(
     objective: QuestObjective,
     userMessage: string,
     agentResponse: string
   ): { shouldCheck: boolean; confidence: number } {
     const signals = {
       fileCreated: /created|wrote|saved.*file/i.test(agentResponse),
       commandRan: /executed|ran.*command/i.test(agentResponse),
       gitOperation: /committed|pushed|branched/i.test(agentResponse),
       userConfirmed: /done|completed|finished/i.test(userMessage),
       agentConfirmed: /you('ve| have) (now |successfully )?completed/i.test(agentResponse),
     };
     
     // Heuristic: if multiple signals present, check verification
     const signalCount = Object.values(signals).filter(Boolean).length;
     return {
       shouldCheck: signalCount >= 2,
       confidence: signalCount / Object.keys(signals).length,
     };
   }
   ```

4. **Frontend Updates**:
   ```typescript
   // In websocket.ts, add new message handler
   case 'quest-event':
     // Forward to all connected clients
     ws.send(JSON.stringify({
       type: 'quest-event',
       payload: {
         event: 'objective-completed',
         questId: payload.questId,
         objectiveId: payload.objectiveId,
       },
       timestamp: new Date().toISOString(),
     }));
     break;
   ```

   ```typescript
   // In CLI.tsx or ChatTerminal.tsx, handle quest events
   useEffect(() => {
     if (!ws) return;
     
     const handler = (event: MessageEvent) => {
       const message = JSON.parse(event.data);
       
       if (message.type === 'quest-event') {
         const { questId, objectiveId } = message.payload;
         
         // Update game store
         gameStore.completeObjective(questId, objectiveId);
         
         // Show toast notification
         showNotification({
           title: 'Objective Complete! ✅',
           message: 'Great work! You completed an objective.',
           type: 'success',
         });
       }
     };
     
     ws.addEventListener('message', handler);
     return () => ws.removeEventListener('message', handler);
   }, [ws]);
   ```

**Pros**:
- ✅ Fully automated - no manual completion needed
- ✅ Works with existing verification system
- ✅ Provides immediate feedback to users
- ✅ Can be tuned with confidence thresholds
- ✅ Server has full context of agent's actions

**Cons**:
- ⚠️ Heuristic-based detection may have false positives/negatives
- ⚠️ Requires careful tuning of detection signals
- ⚠️ May trigger verification checks too frequently (can be rate-limited)

### 3.3 Approach 2: Tool Execution Monitoring

**Description**: Monitor the tools that the agent executes (file writes, command runs) and automatically check verification when relevant tools are used.

**Implementation**:

```typescript
// In copilotBridge.ts - already has tool event handlers
case 'tool_call_end': {
  const toolEnd = update as ACPToolCallEnd;
  
  // ✨ NEW: Check if this tool execution might complete a quest objective
  if (session.questContext?.currentQuest) {
    await checkToolBasedCompletion(
      session.questContext.currentQuest,
      toolEnd.toolName,
      toolEnd.output
    );
  }
  
  session.activeToolCalls = Math.max(0, session.activeToolCalls - 1);
  break;
}

async function checkToolBasedCompletion(
  quest: Quest,
  toolName: string,
  toolOutput: string
): Promise<void> {
  for (const objective of quest.objectives) {
    // Match tool to verification type
    const shouldCheck = (
      (toolName === 'file_write' && objective.verification.type === 'file') ||
      (toolName === 'bash' && objective.verification.type === 'command') ||
      (toolName === 'git' && objective.verification.type === 'git')
    );
    
    if (shouldCheck) {
      const result = await verifyObjective(quest.id, objective.id);
      if (result.success) {
        emitQuestEvent('objective-completed', {
          questId: quest.id,
          objectiveId: objective.id,
        });
      }
    }
  }
}
```

**Pros**:
- ✅ More precise than text analysis
- ✅ Directly tied to agent actions
- ✅ Lower false positive rate

**Cons**:
- ⚠️ Only works when agent uses tools (not for manual tasks)
- ⚠️ Requires mapping tool names to verification types
- ⚠️ Won't work for read-only interactions

### 3.4 Approach 3: Agent Self-Reporting

**Description**: Train agents to explicitly report quest completion using a special format or command.

**Example**:
```markdown
Agent: I've helped you create the README.md file. 

🎯 QUEST_OBJECTIVE_COMPLETE: lorekeeper-01-welcome:obj-readme

Would you like to move on to the next objective?
```

**Implementation**:
Parse agent responses for completion markers:

```typescript
function parseQuestMarkers(response: string): QuestMarker[] {
  const regex = /🎯 QUEST_OBJECTIVE_COMPLETE: ([\w-]+):([\w-]+)/g;
  const markers: QuestMarker[] = [];
  let match;
  
  while ((match = regex.exec(response)) !== null) {
    markers.push({
      questId: match[1],
      objectiveId: match[2],
    });
  }
  
  return markers;
}
```

**Pros**:
- ✅ Most explicit and reliable
- ✅ No heuristics needed
- ✅ Agent is in full control

**Cons**:
- ❌ Requires agent prompt engineering
- ❌ Agents may forget to report
- ❌ Visible markers may break immersion
- ❌ Requires agent to understand quest system deeply

---

## 4. Recommended Implementation Plan

### Phase 1: Context Injection (Low Risk, High Value)

**Goal**: Enable agents to see and respond to quest context

**Steps**:
1. Add `QuestContext` interface to shared types
2. Create server-side function to fetch current quest for an agent
3. Modify `buildPromptWithContext()` to include quest context section
4. Update WebSocket handler to fetch and pass quest context
5. Test with various quest states (no quest, in progress, multiple objectives)

**Estimated Effort**: 4-6 hours
**Risk**: Low - purely additive, no existing functionality affected

**Success Criteria**:
- ✅ Agents mention quest objectives in their responses
- ✅ Agents provide contextual hints based on current quest
- ✅ Context updates correctly as quests progress

### Phase 2: Automatic Verification (Medium Risk, High Value)

**Goal**: Automatically check quest completion after relevant interactions

**Steps**:
1. Add response accumulation to `sendMessage()` flow
2. Implement `detectCompletionSignals()` heuristic function
3. Wire up automatic verification calls after agent responses
4. Add quest event emission to WebSocket server
5. Implement frontend handlers for quest events
6. Add toast notifications for objective completion

**Estimated Effort**: 8-12 hours
**Risk**: Medium - requires careful tuning of detection heuristics

**Success Criteria**:
- ✅ File-based objectives complete automatically after agent helps create files
- ✅ Command-based objectives complete after successful command execution
- ✅ False positive rate < 5%
- ✅ Users receive immediate feedback on completion

### Phase 3: Tool-Based Completion (Low Risk, Medium Value)

**Goal**: Monitor tool execution for precise completion detection

**Steps**:
1. Add tool execution tracking to quest context
2. Map tool names to verification types
3. Trigger verification after relevant tool completions
4. Add rate limiting to prevent excessive verification calls

**Estimated Effort**: 4-6 hours
**Risk**: Low - builds on existing tool event system

**Success Criteria**:
- ✅ Tool-based completion works alongside response analysis
- ✅ Reduces false positives from heuristic approach
- ✅ Verification runs at appropriate times

### Phase 4: Agent Awareness Refinement (Optional)

**Goal**: Improve agent understanding and reporting of quest progress

**Steps**:
1. Add quest progress instructions to agent system prompts
2. Experiment with completion marker format
3. Train agents to provide quest-aware guidance
4. Add analytics to track completion accuracy

**Estimated Effort**: 6-8 hours
**Risk**: Medium - requires prompt engineering iteration

---

## 5. Technical Considerations

### 5.1 Performance

**Context Injection Impact**:
- Quest context typically 100-300 tokens
- With 6-turn history, total prompt ~2000-3000 tokens
- OpenAI models handle this easily (128k+ context)
- Minimal latency impact

**Verification Frequency**:
- Limit to 1 verification check per objective per minute
- Cache verification results for 30 seconds
- Use debouncing for rapid message exchanges

### 5.2 Security

**Quest Context Leakage**:
- Quest context should not reveal solutions
- Hints are intentionally vague
- Verification logic runs server-side only

**Malicious Completion**:
- Verification still runs the actual checks
- Heuristics only trigger verification, don't bypass it
- Manual verification requires user confirmation

### 5.3 User Experience

**Notification Strategy**:
- Toast notification on objective completion
- Update quest sidebar in real-time
- Play success sound effect (if enabled)
- Don't interrupt ongoing conversation

**Fallback Behavior**:
- If automatic completion fails, manual completion still available
- Clear indication of which objectives are complete
- "Check Progress" button to manually trigger verification

### 5.4 Testing Strategy

**Unit Tests**:
- Test `buildPromptWithContext()` with various quest states
- Test `detectCompletionSignals()` with sample responses
- Test quest context fetching and caching

**Integration Tests**:
- Test full message flow with quest context
- Test automatic verification triggering
- Test WebSocket event propagation

**E2E Tests**:
- Complete quest through chat interaction
- Verify UI updates correctly
- Test with multiple agents and quests

---

## 6. Alternative Considerations

### 6.1 GraphQL Subscription for Quest Updates

Instead of WebSocket custom messages, use GraphQL subscriptions:

**Pros**:
- Type-safe schema
- Standard protocol
- Good tooling support

**Cons**:
- Requires GraphQL server setup
- Overkill for this use case
- Additional complexity

**Verdict**: Stick with WebSocket - simpler and already in place.

### 6.2 Server-Sent Events (SSE)

Use SSE for quest updates instead of bidirectional WebSocket:

**Pros**:
- Simpler than WebSocket for one-way updates
- Built-in reconnection

**Cons**:
- Already using WebSocket for chat
- Would need separate connection
- No advantage over current approach

**Verdict**: Not recommended - WebSocket is already sufficient.

### 6.3 Polling-Based Verification

Poll quest status from frontend instead of server push:

**Pros**:
- Simpler server implementation
- No need for event system

**Cons**:
- Inefficient - polls even when no changes
- Delayed feedback to users
- Higher server load

**Verdict**: Event-based approach is superior.

---

## 7. Example Scenarios

### Scenario 1: File Creation Quest

**Quest**: Create a `README.md` file with project description

**User**: "Can you help me create a README?"

**Agent Response** (with context):
> "Of course! I can see you're working on the 'Documentation Basics' quest. Let's create a README.md file together.
> 
> [proceeds to help create file]
> 
> Great! Your README is now created. This completes the first objective of your current quest!"

**System Actions**:
1. Context injected: Agent sees quest objectives
2. Agent helps create file
3. File write tool executes
4. Server detects tool completion
5. Verification runs: checks if README.md exists
6. Frontend receives completion event
7. UI shows toast: "Objective Complete! ✅"

### Scenario 2: Multi-Step Git Quest

**Quest**: Create a branch, make a commit, push to remote

**Interaction 1**:
- User: "How do I create a branch?"
- Agent: Explains branching
- No completion triggered (explanation only)

**Interaction 2**:
- User: "I created the branch 'feature/new-ui'"
- Agent: "Great! Now let's make a commit..."
- Server detects git tool usage
- Verification checks: branch exists ✅
- First objective completes automatically

**Interaction 3**:
- User: "I pushed my commit"
- Agent: "Excellent! You've completed all objectives!"
- Server detects push confirmation
- Verification checks: commits exist, remote updated ✅
- Quest completes, agent unlocks

---

## 8. Risks and Mitigations

### 8.1 False Positive Completions

**Risk**: System marks objectives complete when they're not actually finished

**Mitigations**:
- Verification is still required - heuristics only trigger checks
- Confidence thresholds can be tuned
- Manual completion always available as fallback
- Analytics to track false positive rate

### 8.2 Context Overhead

**Risk**: Adding quest context increases token usage and latency

**Mitigations**:
- Quest context is typically small (100-300 tokens)
- Only include active quest, not all quests
- Omit context when no quest is active
- Monitor token usage and optimize formatting

### 8.3 Agent Confusion

**Risk**: Quest context might confuse agents or lead to poor responses

**Mitigations**:
- Clear formatting separates context from conversation
- Agents are instructed to "consider" objectives, not rigidly follow
- User message always takes priority
- Can be disabled per-agent if issues arise

### 8.4 Race Conditions

**Risk**: Quest state updates might conflict with concurrent operations

**Mitigations**:
- Use atomic operations for state updates
- Implement optimistic locking on progress file
- Debounce verification checks
- Frontend handles state reconciliation

---

## 9. Success Metrics

### 9.1 Context Injection Success

- ✅ Agents reference quest objectives in > 80% of responses
- ✅ Users report agents feel "aware" of their progress
- ✅ Quest context loads in < 50ms
- ✅ No increase in agent error rates

### 9.2 Automatic Completion Success

- ✅ > 70% of file/command objectives complete automatically
- ✅ False positive rate < 5%
- ✅ Time to completion reduced by > 50%
- ✅ User satisfaction scores increase

### 9.3 System Health

- ✅ No performance degradation (< 5% latency increase)
- ✅ Verification API stays under 100ms p95
- ✅ Zero critical bugs in production
- ✅ Clean error handling and fallbacks

---

## 10. Conclusion

### Recommended Approach Summary

**Context Injection**: Use Approach A (Dev Message / Hidden System Message)
- Inject quest context into `buildPromptWithContext()`
- Include current quest title, objectives, and hints
- Format clearly to guide agent responses

**Quest Completion**: Use Approach 1 (Server-Side Response Analysis) + Approach 2 (Tool Monitoring)
- Analyze agent responses for completion signals
- Monitor tool executions for verification triggers
- Emit events to frontend for real-time updates
- Keep manual completion as fallback

### Implementation Priority

1. **Phase 1** (Essential): Context injection - enables quest-aware responses
2. **Phase 2** (High Value): Automatic verification - improves UX significantly
3. **Phase 3** (Enhancement): Tool-based completion - reduces false positives
4. **Phase 4** (Polish): Agent awareness refinement - improves accuracy

### Next Steps

1. Review this document with the team
2. Create implementation tickets for Phase 1 & 2
3. Set up metrics dashboard for tracking success
4. Schedule design review before starting Phase 2
5. Plan user testing sessions after Phase 1 deployment

---

## Appendix: References

- **ACP Protocol**: `@agentclientprotocol/sdk` documentation
- **Quest Types**: `src/types/quest.ts`
- **Copilot Bridge**: `server/services/copilotBridge.ts`
- **Game Store**: `src/stores/gameStore.ts`
- **WebSocket Protocol**: `server/websocket.ts`

---

**Document Version**: 1.0  
**Last Updated**: 2026-02-10  
**Status**: Ready for Review
