import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { loadAgentDefinitions, agentDefinitionsToObject } from './services/agentsParser.js';
import { copilotBridge, type AgentId } from './services/copilotBridge.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

interface CommandPayload {
  command: string;
  args: string[];
}

// Built-in commands
const BUILTIN_COMMANDS = ['help', 'quest', 'hint', 'verify', 'switch', 'history', 'clear'];

/**
 * Parse user input to detect built-in commands
 */
function parseCommand(input: string): { type: 'builtin' | 'chat'; command?: string; args?: string[]; content?: string } {
  const trimmed = input.trim();
  
  if (trimmed.startsWith('/')) {
    const parts = trimmed.slice(1).split(/\s+/);
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);
    
    if (BUILTIN_COMMANDS.includes(command)) {
      return { type: 'builtin', command, args };
    }
  }
  
  return { type: 'chat', content: trimmed };
}

/**
 * Handle built-in commands
 */
function handleBuiltinCommand(
  ws: WebSocket,
  command: string,
  args: string[],
  currentAgent: AgentId
): void {
  let response = '';
  
  switch (command) {
    case 'help':
      response = `
📜 **Available Commands**

/help          - Show this help message
/quest         - Show current quest objectives
/hint          - Request a hint from the current agent
/verify        - Manually trigger quest verification
/switch <agent> - Switch to a different agent (lorekeeper, blacksmith, boredguy, protege, wizard)
/history       - Show conversation history with current agent
/clear         - Clear the terminal

Or just type your message to chat with the current agent!
`;
      break;
      
    case 'switch':
      if (args.length === 0) {
        response = '⚠️ Usage: /switch <agent>\nAvailable: lorekeeper, blacksmith, boredguy, protege, wizard';
      } else {
        const targetAgent = args[0].toLowerCase() as AgentId;
        const validAgents: AgentId[] = ['lorekeeper', 'blacksmith', 'boredguy', 'protege', 'wizard'];
        if (validAgents.includes(targetAgent)) {
          sendMessage(ws, 'switch-agent', { agentId: targetAgent });
          return;
        } else {
          response = `⚠️ Unknown agent: ${args[0]}\nAvailable: lorekeeper, blacksmith, boredguy, protege, wizard`;
        }
      }
      break;
      
    case 'history':
      const history = copilotBridge.getHistory(currentAgent);
      if (history.length === 0) {
        response = '📜 No conversation history with this agent yet.';
      } else {
        response = '📜 **Conversation History**\n\n' +
          history.map(h => `**${h.role === 'user' ? 'You' : 'Agent'}**: ${h.content}`).join('\n\n');
      }
      break;
      
    case 'clear':
      sendMessage(ws, 'clear', {});
      return;
      
    case 'quest':
      response = '📋 Use the quest panel above to view current objectives.\n(Quest integration coming soon!)';
      break;
      
    case 'hint':
      response = '💡 Requesting hint from agent...\n(Hint integration coming soon!)';
      break;
      
    case 'verify':
      response = '✅ Triggering verification...\n(Verification integration coming soon!)';
      break;
      
    default:
      response = `⚠️ Unknown command: /${command}\nType /help for available commands.`;
  }
  
  sendMessage(ws, 'output', {
    agentId: currentAgent,
    content: response,
    isComplete: true,
    isSystem: true,
  });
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
  console.log('🔌 Initializing WebSocket server for CLI...');
  
  // Load agent definitions
  const agentDefinitions = await loadAgentDefinitions(__dirname);
  copilotBridge.setAgentDefinitions(agentDefinitions);
  
  // Check Copilot availability
  await copilotBridge.checkCopilotAvailable();
  
  const wss = new WebSocketServer({ server, path: '/ws/cli' });
  
  wss.on('connection', (ws: WebSocket) => {
    console.log('🔗 CLI WebSocket client connected');
    
    let currentAgent: AgentId = 'lorekeeper';
    
    // Send initial connection message with agent definitions
    sendMessage(ws, 'connected', {
      message: 'Connected to Storm the Keep CLI',
      agentDefinitions: agentDefinitionsToObject(agentDefinitions),
    });
    
    ws.on('message', async (data: Buffer) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'init-session': {
            // Pre-initialize ACP session for faster first response
            const { agentId } = message.payload as SwitchAgentPayload;
            currentAgent = agentId;
            
            console.log(`📦 Received init-session for ${agentId}`);
            
            try {
              // Initialize the session (this warms up the connection)
              const initialized = await copilotBridge.initializeSession(agentId);
              if (initialized) {
                console.log(`✅ Session initialized for ${agentId}`);
                sendMessage(ws, 'session-ready', { agentId });
              } else {
                console.log(`⏭️ Session already exists for ${agentId}`);
                // Still notify client that session is ready
                sendMessage(ws, 'session-ready', { agentId });
              }
            } catch (error) {
              console.error('Error initializing session:', error);
              // Send error to client so they can handle it
              sendMessage(ws, 'session-error', {
                agentId,
                error: error instanceof Error ? error.message : 'Failed to initialize AI session'
              });
            }
            break;
          }
          
          case 'input': {
            const { agentId, content } = message.payload as InputPayload;
            currentAgent = agentId;
            
            // Parse for built-in commands
            const parsed = parseCommand(content);
            
            if (parsed.type === 'builtin' && parsed.command) {
              handleBuiltinCommand(ws, parsed.command, parsed.args || [], currentAgent);
            } else if (parsed.content) {
              // Send to Copilot bridge
              await copilotBridge.sendMessage(
                agentId,
                parsed.content,
                // onChunk
                (chunk: string) => {
                  sendMessage(ws, 'output', {
                    agentId,
                    content: chunk,
                    isComplete: false,
                  });
                },
                // onComplete
                () => {
                  sendMessage(ws, 'output', {
                    agentId,
                    content: '',
                    isComplete: true,
                  });
                },
                // onError
                (error: Error) => {
                  sendMessage(ws, 'error', {
                    message: error.message,
                    agentId,
                  });
                }
              );
            }
            break;
          }
          
          case 'switch-agent': {
            const { agentId } = message.payload as SwitchAgentPayload;
            currentAgent = agentId;
            sendMessage(ws, 'agent-switched', { agentId });
            break;
          }
          
          case 'command': {
            const { command, args } = message.payload as CommandPayload;
            handleBuiltinCommand(ws, command, args, currentAgent);
            break;
          }
          
          case 'cancel': {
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
      console.log('🔌 CLI WebSocket client disconnected');
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });
  
  console.log('✅ WebSocket server initialized at /ws/cli');
  return wss;
}

export default initWebSocket;
