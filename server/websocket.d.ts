import { WebSocketServer } from 'ws';
import { Server } from 'http';
/**
 * Initialize WebSocket server
 */
export declare function initWebSocket(server: Server): Promise<WebSocketServer>;
export default initWebSocket;
