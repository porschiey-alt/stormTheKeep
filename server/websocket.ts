import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { loadMergedAgentConfig, mergedDefinitionsToObject, loadRootAgentConfig } from './services/agentConfigMerger.js';
import { initializeAgentRegistry, getAgentIds, isValidAgentId } from './services/agentRegistry.js';
import { copilotBridge, type AgentId, type PermissionRequest } from './services/copilotBridge.js';
import { fetchQuestContext, fetchCurrentQuest } from './utils/questContext.js';
import {
  getPendingChatObjectives,
  buildVerificationPrompt,
  parseVerificationResponse,
} from './utils/chatVerifier.js';
import { backendTelemetry } from './services/telemetry.js';

// PTY manager type for type safety
type PTYManagerType = typeof import('./services/ptyManager.js').ptyManager;

// PTY manager is temporarily disabled due to node-pty Windows AttachConsole issues.
// The ACP mode provides full Copilot functionality including permissions.
// TODO (review by 2025-12-31): Re-enable PTY mode and fully restore node-pty usage once
//       the Windows AttachConsole issues are resolved and verified upstream. Until then,
//       node-pty remains a dependency intentionally for planned PTY support.
const ptyManager: PTYManagerType | null = null;
console.log('PTY mode currently disabled due to node-pty Windows AttachConsole issues - using ACP mode for Copilot integration');

// Terminal mode - PTY provides true CLI experience, ACP is for structured AI chat
type TerminalMode = 'pty' | 'acp';

// WebSocket message types
interface WSMessage {
  type: string;
  payload: unknown;
  timestamp?: string;
}

interface InputPayload {
  agentId: AgentId;
  content: string;
}

interface SwitchAgentPayload {
  agentId: AgentId;
}

interface PermissionResponsePayload {
  permissionId: string;
  outcome: 'approved' | 'approved_session' | 'denied' | 'cancelled';
  editedInput?: string;
}

// PTY mode is currently disabled - this payload is unused but kept for future PTY support
// interface ResizePayload {
//   cols: number;
//   rows: number;
// }

// Storm-the-Keep specific commands - only these are intercepted
const STORM_COMMANDS = ['quest', 'hint', 'verify', 'switch', 'history', 'clear', 'mode'];

/**
 * Parse user input to detect Storm-specific built-in commands
 */
function parseCommand(input: string): { type: 'builtin' | 'passthrough'; command?: string; args?: string[]; content?: string } {
  const trimmed = input.trim();
  
  if (trimmed.startsWith('/')) {
    const parts = trimmed.slice(1).split(/\s+/);
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);
    
    if (STORM_COMMANDS.includes(command)) {
      return { type: 'builtin', command, args };
    }
  }
  
  return { type: 'passthrough', content: trimmed };
}

/**
 * Handle Storm-specific built-in commands
 */
function handleBuiltinCommand(
  ws: WebSocket,
  command: string,
  args: string[],
  currentAgent: AgentId,
  currentMode: TerminalMode
): { response?: string; newMode?: TerminalMode } {
  let response = '';
  let newMode: TerminalMode | undefined;
  
  switch (command) {
    case 'mode':
      if (args.length === 0) {
        response = `Current mode: **${currentMode}**\n\n` +
          `Available modes:\n` +
          `  /mode pty  - Full Copilot CLI (supports /plugins, /mcp, etc.)\n` +
          `  /mode acp  - Structured AI chat mode\n\n` +
          `PTY mode provides the true Copilot CLI experience.`;
      } else {
        const targetMode = args[0].toLowerCase();
        if (targetMode === 'pty' || targetMode === 'acp') {
          newMode = targetMode as TerminalMode;
          response = `Switching to ${targetMode.toUpperCase()} mode...`;
        } else {
          response = `Unknown mode: ${args[0]}\nAvailable: pty, acp`;
        }
      }
      break;

    case 'quest':
      response = '📋 Use the quest panel above to view current objectives.\n(Quest integration coming soon!)';
      break;
      
    case 'hint':
      response = '💡 Requesting hint from agent...\n(Hint integration coming soon!)';
      break;
      
    case 'verify':
      response = 'Triggering verification...\n(Verification integration coming soon!)';
      break;
      
    case 'switch':
      if (args.length === 0) {
        const validAgents = getAgentIds();
        response = `Usage: /switch <agent>\nAvailable: ${validAgents.join(', ')}`;
      } else {
        const targetAgent = args[0].toLowerCase() as AgentId;
        if (isValidAgentId(targetAgent)) {
          sendMessage(ws, 'switch-agent', { agentId: targetAgent });
          return {};
        } else {
          const validAgents = getAgentIds();
          response = `Unknown agent: ${args[0]}\nAvailable: ${validAgents.join(', ')}`;
        }
      }
      break;
      
    case 'history':
      const history = copilotBridge.getHistory(currentAgent);
      if (history.length === 0) {
        response = 'No conversation history with this agent yet.';
      } else {
        response = '**Conversation History**\n\n' +
          history.map(h => `**${h.role === 'user' ? 'You' : 'Agent'}**: ${h.content}`).join('\n\n');
      }
      break;
      
    case 'clear':
      sendMessage(ws, 'clear', {});
      return {};
      
    default:
      response = `Unknown command: /${command}\nStorm commands: /quest, /hint, /verify, /switch, /history, /clear, /mode`;
  }
  
  return { response, newMode };
}

/**
 * Send a WebSocket message
 */
function sendMessage(ws: WebSocket, type: string, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type,
      payload,
      timestamp: new Date().toISOString(),
    }));
  }
}

/**
 * Initialize WebSocket server
 */
export async function initWebSocket(server: Server): Promise<WebSocketServer> {
  console.log('Initializing WebSocket server for CLI (PTY + ACP modes)...');
  
  // Load merged agent definitions (root + repo)
  const { definitions: agentDefinitions, unlockOrder } = await loadMergedAgentConfig();
  copilotBridge.setAgentDefinitions(agentDefinitions);
  
  // Initialize agent registry for runtime lookups
  const rootConfig = await loadRootAgentConfig();
  initializeAgentRegistry(rootConfig);
  
  console.log(`Loaded agent unlock order: ${unlockOrder.join(', ')}`);
  
  // Check Copilot availability
  const copilotAvailable = await copilotBridge.checkCopilotAvailable();
  // PTY availability depends on both ptyManager loading successfully AND Copilot being available
  const ptyAvailable = ptyManager ? await ptyManager.checkCopilotAvailable() : false;
  
  console.log(`Copilot ACP mode: ${copilotAvailable ? 'available' : 'unavailable'}`);
  console.log(`Copilot PTY mode: ${ptyAvailable ? 'available' : 'unavailable'}${!ptyManager ? ' (node-pty unavailable)' : ''}`);
  
  const wss = new WebSocketServer({ server, path: '/ws/cli' });
  
  wss.on('connection', (ws: WebSocket) => {
    console.log('CLI WebSocket client connected');
    
    // Track WebSocket connection
    backendTelemetry.trackEvent({
      name: 'WebSocketConnectionChanged',
      properties: {
        status: 'connected',
      },
    });
    
    let currentAgent: AgentId = 'lorekeeper';
    // Default to ACP mode (more reliable across platforms)
    let currentMode: TerminalMode = 'acp';
    // Whether LLM-based quest verification is currently running
    let isVerifyingQuest = false;
    // Queue for messages that arrive while verification is running
    let pendingInputQueue: Array<{ agentId: AgentId; content: string }> = [];
    
    // PTY event listeners (disabled - PTY mode currently unavailable)
    // When PTY mode is re-enabled, uncomment these handlers:
    // const onPtyOutput = (data: { agentId: AgentId; data: string; isRaw: boolean }) => {
    //   if (data.agentId === currentAgent && currentMode === 'pty') {
    //     sendMessage(ws, 'pty-output', {
    //       agentId: data.agentId,
    //       data: data.data,
    //     });
    //   }
    // };
    // 
    // const onPtyReady = (data: { agentId: AgentId }) => {
    //   if (data.agentId === currentAgent) {
    //     sendMessage(ws, 'pty-ready', { agentId: data.agentId });
    //   }
    // };
    // 
    // const onPtyPermissionPrompt = (data: { agentId: AgentId; data: string }) => {
    //   if (data.agentId === currentAgent) {
    //     sendMessage(ws, 'pty-permission-prompt', {
    //       agentId: data.agentId,
    //       prompt: data.data,
    //     });
    //   }
    // };
    // 
    // const onPtyExit = (data: { agentId: AgentId; exitCode: number; signal: number | undefined }) => {
    //   sendMessage(ws, 'pty-exit', data);
    // };
    
    // Subscribe to PTY manager events (disabled - PTY mode currently unavailable)
    // When PTY mode is re-enabled, uncomment the following:
    // if (ptyManager) {
    //   ptyManager.on('output', onPtyOutput);
    //   ptyManager.on('ready', onPtyReady);
    //   ptyManager.on('permission-prompt', onPtyPermissionPrompt);
    //   ptyManager.on('exit', onPtyExit);
    // }
    
    // Set up ACP event listeners (for permission requests in ACP mode)
    const onPermissionRequest = (request: PermissionRequest) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'permission-request', request);
      }
    };
    
    const onPermissionTimeout = (data: { id: string; agentId: AgentId }) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'permission-timeout', data);
      }
    };
    
    const onToolStart = (data: { agentId: AgentId; tool: string; callId?: string }) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'tool-start', data);
      }
    };
    
    const onToolOutput = (data: { agentId: AgentId; output: string; callId?: string }) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'tool-output', data);
      }
    };
    
    const onToolEnd = (data: { agentId: AgentId; tool: string; success: boolean; callId?: string }) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'tool-end', data);
      }
    };
    
    const onToolError = (data: { agentId: AgentId; error: string; callId?: string }) => {
      if (currentMode === 'acp') {
        sendMessage(ws, 'tool-error', data);
      }
    };
    
    const onThoughtChunk = (data: { agentId: AgentId; text: string }) => {
      if (currentMode === 'acp' && data.agentId === currentAgent) {
        sendMessage(ws, 'thought-chunk', data);
      }
    };
    
    const onIntermediateMessage = (data: { agentId: AgentId; content: string }) => {
      if (currentMode === 'acp' && data.agentId === currentAgent) {
        // Send intermediate message as a complete message that should be displayed immediately
        sendMessage(ws, 'intermediate-message', data);
      }
    };
    
    copilotBridge.on('permission-request', onPermissionRequest);
    copilotBridge.on('permission-timeout', onPermissionTimeout);
    copilotBridge.on('tool-start', onToolStart);
    copilotBridge.on('tool-output', onToolOutput);
    copilotBridge.on('tool-end', onToolEnd);
    copilotBridge.on('tool-error', onToolError);
    copilotBridge.on('thought-chunk', onThoughtChunk);
    copilotBridge.on('intermediate-message', onIntermediateMessage);
    
    // Send initial connection message
    sendMessage(ws, 'connected', {
      message: 'Connected to Storm the Keep CLI',
      agentDefinitions: mergedDefinitionsToObject(agentDefinitions),
      mode: currentMode,
      modesAvailable: {
        pty: ptyAvailable,
        acp: copilotAvailable,
      },
    });
    
    ws.on('message', async (data: Buffer) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'init-session': {
            const { agentId } = message.payload as SwitchAgentPayload;
            currentAgent = agentId;
            
            console.log(`Initializing session for ${agentId} in ${currentMode} mode`);
            
            try {
              // PTY mode is currently disabled - always use ACP mode
              if (currentMode === 'pty') {
                sendMessage(ws, 'error', { message: 'PTY mode is currently disabled. Using ACP mode instead.' });
                currentMode = 'acp';
              }
              
              // Initialize ACP session
              const initialized = await copilotBridge.initializeSession(agentId);
              if (initialized) {
                sendMessage(ws, 'session-ready', { agentId, mode: 'acp' });
              }
            } catch (error) {
              console.error('Error initializing session:', error);
              sendMessage(ws, 'session-error', {
                agentId,
                error: error instanceof Error ? error.message : 'Failed to initialize session'
              });
            }
            break;
          }
          
          case 'input': {
            const { agentId, content } = message.payload as InputPayload;
            currentAgent = agentId;
            
            // If LLM verification is in progress, queue this message for later
            if (isVerifyingQuest) {
              console.log(`[Queue] Queuing message during verification: "${content.slice(0, 40)}..."`);
              pendingInputQueue.push({ agentId, content });
              sendMessage(ws, 'input-queued', { agentId, position: pendingInputQueue.length });
              break;
            }
            
            // Parse for Storm-specific commands
            const parsed = parseCommand(content);
            
            if (parsed.type === 'builtin' && parsed.command) {
              const result = handleBuiltinCommand(ws, parsed.command, parsed.args || [], currentAgent, currentMode);
              
              if (result.response) {
                sendMessage(ws, 'output', {
                  agentId: currentAgent,
                  content: result.response,
                  isComplete: true,
                  isSystem: true,
                });
              }
              
              // Handle mode switch
              if (result.newMode && result.newMode !== currentMode) {
                currentMode = result.newMode;
                sendMessage(ws, 'mode-changed', { mode: currentMode });
                
                // PTY mode is currently disabled - always use ACP
                if (currentMode === 'pty') {
                  sendMessage(ws, 'error', { message: 'PTY mode is currently disabled. Using ACP mode instead.' });
                  currentMode = 'acp';
                }
              }
            } else {
              // PTY mode is currently disabled - always use ACP mode
              // ACP mode - send through copilotBridge
              
              // Fetch quest context for this agent
              const questContext = await fetchQuestContext(agentId);
              const currentQuest = await fetchCurrentQuest(agentId);
              let fullResponse = '';

              await copilotBridge.sendMessage(
                agentId,
                parsed.content!,
                (chunk: string) => {
                  fullResponse += chunk;
                  sendMessage(ws, 'output', {
                    agentId,
                    content: chunk,
                    isComplete: false,
                  });
                },
                () => {
                  sendMessage(ws, 'output', {
                    agentId,
                    content: '',
                    isComplete: true,
                  });
                },
                (error: Error) => {
                  sendMessage(ws, 'error', {
                    message: error.message,
                    agentId,
                  });
                },
                questContext
              );

              // Post-response LLM-based chat verification
              // Only runs if there are incomplete chat-type objectives
              if (currentQuest && questContext) {
                const completedMap: Record<string, boolean> = {};
                for (const obj of questContext.objectives) {
                  completedMap[obj.id] = obj.completed;
                }

                const pendingObjectives = getPendingChatObjectives(currentQuest, completedMap);

                if (pendingObjectives.length > 0) {
                  // Get conversation history for context
                  const conversationHistory = copilotBridge.getHistory(agentId);

                  const verificationPrompt = buildVerificationPrompt(
                    pendingObjectives,
                    parsed.content!,
                    fullResponse,
                    conversationHistory
                  );

                  // Notify frontend that verification is starting
                  isVerifyingQuest = true;
                  sendMessage(ws, 'quest-verification-start', { agentId });

                  try {
                    const llmResponse = await copilotBridge.sendVerificationPrompt(agentId, verificationPrompt);
                    const matched = parseVerificationResponse(llmResponse, pendingObjectives);

                    for (const match of matched) {
                      console.log(`[ChatVerify] Objective ${match.objectiveId} completed via ${match.matchedOn} for quest ${currentQuest.id}`);
                      sendMessage(ws, 'quest-objective-completed', {
                        questId: currentQuest.id,
                        objectiveId: match.objectiveId,
                        matchedOn: match.matchedOn,
                      });
                    }
                  } catch (verifyError) {
                    console.error('[ChatVerify] LLM verification failed:', verifyError);
                  } finally {
                    isVerifyingQuest = false;
                    sendMessage(ws, 'quest-verification-end', { agentId });

                    // Process any queued messages that arrived during verification
                    while (pendingInputQueue.length > 0) {
                      const queued = pendingInputQueue.shift()!;
                      console.log(`[Queue] Processing queued message for ${queued.agentId}: "${queued.content.slice(0, 40)}..."`);
                      // Re-dispatch the queued message through the normal input handler
                      // by emitting a synthetic 'message' event on the websocket
                      const syntheticMessage = JSON.stringify({
                        type: 'input',
                        payload: { agentId: queued.agentId, content: queued.content },
                        timestamp: new Date().toISOString(),
                      });
                      ws.emit('message', Buffer.from(syntheticMessage));
                      // Only process one at a time - the next one will be picked up
                      // after this message completes
                      break;
                    }
                  }
                }
              }
            }
            break;
          }
          
          case 'pty-input': {
            // Raw PTY input (for things like arrow keys, ctrl sequences)
            // PTY mode is currently disabled
            sendMessage(ws, 'error', { message: 'PTY mode is currently disabled' });
            break;
          }
          
          case 'pty-resize': {
            // PTY mode is currently disabled
            // No-op: ACP mode doesn't require terminal resize handling
            break;
          }
          
          case 'permission-response': {
            if (currentMode === 'acp') {
              // ACP mode permission response
              const { permissionId, outcome, editedInput } = message.payload as PermissionResponsePayload;
              
              if (editedInput && (outcome === 'approved' || outcome === 'approved_session')) {
                // User provided edited input - cancel the original permission and send the edited command
                copilotBridge.resolvePermission(permissionId, 'cancelled', editedInput);
                
                // Send the edited command as a new message
                await copilotBridge.sendMessage(
                  currentAgent,
                  editedInput,
                  (chunk: string) => {
                    sendMessage(ws, 'output', {
                      agentId: currentAgent,
                      content: chunk,
                      isComplete: false,
                    });
                  },
                  () => {
                    sendMessage(ws, 'output', {
                      agentId: currentAgent,
                      content: '',
                      isComplete: true,
                    });
                  },
                  (error: Error) => {
                    sendMessage(ws, 'error', {
                      agentId: currentAgent,
                      message: error.message,
                    });
                  }
                );
              } else {
                // Normal permission resolution
                copilotBridge.resolvePermission(permissionId, outcome, editedInput);
              }
            } else {
              // PTY mode is currently disabled
              sendMessage(ws, 'error', { message: 'PTY mode is currently disabled' });
            }
            break;
          }
          
          case 'switch-agent': {
            const { agentId } = message.payload as SwitchAgentPayload;
            currentAgent = agentId;
            sendMessage(ws, 'agent-switched', { agentId });
            break;
          }
          
          case 'set-mode': {
            const { mode } = message.payload as { mode: TerminalMode };
            if ((mode === 'pty' && ptyAvailable) || (mode === 'acp' && copilotAvailable)) {
              currentMode = mode;
              sendMessage(ws, 'mode-changed', { mode });
            } else {
              sendMessage(ws, 'error', { message: `Mode ${mode} is not available` });
            }
            break;
          }
          
          case 'cancel': {
            // PTY mode is currently disabled; always cancel via Copilot bridge
            copilotBridge.cancelProcessing(currentAgent);
            sendMessage(ws, 'cancelled', { agentId: currentAgent });
            break;
          }
          
          case 'clear-history': {
            const { agentId } = message.payload as { agentId: AgentId };
            copilotBridge.clearHistory(agentId);
            sendMessage(ws, 'history-cleared', { agentId });
            break;
          }
          
          case 'restore-quest-context': {
            const { questId, objectiveProgress } = message.payload as {
              questId: string;
              objectiveProgress: Record<string, boolean>;
            };
            const completedCount = Object.values(objectiveProgress).filter(Boolean).length;
            console.log(`[QuestContext] Client restored quest context: quest=${questId}, completed=${completedCount} objectives`);
            break;
          }
          
          default:
            console.log('Unknown message type:', message.type);
        }
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
        sendMessage(ws, 'error', {
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });
    
    ws.on('close', () => {
      console.log('CLI WebSocket client disconnected');
      
      // Track WebSocket disconnection
      backendTelemetry.trackEvent({
        name: 'WebSocketConnectionChanged',
        properties: {
          status: 'disconnected',
        },
      });
      
      // PTY mode is currently disabled - no PTY event cleanup needed
      
      // Unsubscribe from ACP events
      copilotBridge.off('permission-request', onPermissionRequest);
      copilotBridge.off('permission-timeout', onPermissionTimeout);
      copilotBridge.off('tool-start', onToolStart);
      copilotBridge.off('tool-output', onToolOutput);
      copilotBridge.off('tool-end', onToolEnd);
      copilotBridge.off('tool-error', onToolError);
      copilotBridge.off('thought-chunk', onThoughtChunk);
      copilotBridge.off('intermediate-message', onIntermediateMessage);
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });
  
  console.log('WebSocket server initialized at /ws/cli (PTY + ACP modes)');
  return wss;
}

export default initWebSocket;
