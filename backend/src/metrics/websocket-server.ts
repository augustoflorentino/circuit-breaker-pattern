import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { MetricsCollector } from './metrics-collector';
import { CircuitBreakerManager } from '../circuit-breaker/circuit-breaker-manager';
import { logger } from '../common/logger';

/**
 * WebSocket server for real-time metrics updates
 */
export class MetricsWebSocketServer {
  private wss: WebSocketServer;
  private clients: Set<WebSocket> = new Set();

  constructor(
    server: Server,
    private metricsCollector: MetricsCollector,
    private breakerManager: CircuitBreakerManager
  ) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.setupWebSocket();
    this.setupMetricsStreaming();
  }

  private setupWebSocket(): void {
    this.wss.on('connection', (ws: WebSocket) => {
      logger.info('WebSocket client connected');
      this.clients.add(ws);

      const initialData = {
        type: 'initial',
        metrics: this.breakerManager.getAllMetrics(),
        events: this.metricsCollector.getRecentEvents(50),
      };
      ws.send(JSON.stringify(initialData));

      ws.on('message', (message: string) => {
        try {
          const data = JSON.parse(message.toString());
          this.handleClientMessage(ws, data);
        } catch (error) {
          logger.error('Failed to parse WebSocket message', error);
        }
      });

      ws.on('close', () => {
        logger.info('WebSocket client disconnected');
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        logger.error('WebSocket error', error);
        this.clients.delete(ws);
      });
    });
  }

  private setupMetricsStreaming(): void {
    this.metricsCollector.on('event', (event) => {
      this.broadcast({
        type: 'event',
        event,
        metrics: this.breakerManager.getAllMetrics(),
      });
    });

    setInterval(() => {
      this.broadcast({
        type: 'heartbeat',
        metrics: this.breakerManager.getAllMetrics(),
        timestamp: Date.now(),
      });
    }, 5000);
  }

  private handleClientMessage(ws: WebSocket, data: any): void {
    switch (data.type) {
      case 'reset':
        if (data.breakerName) {
          this.breakerManager.reset(data.breakerName);
        } else {
          this.breakerManager.resetAll();
        }
        break;

      case 'getMetrics':
        ws.send(
          JSON.stringify({
            type: 'metrics',
            metrics: this.breakerManager.getAllMetrics(),
          })
        );
        break;

      case 'getEvents':
        ws.send(
          JSON.stringify({
            type: 'events',
            events: this.metricsCollector.getRecentEvents(data.limit || 100),
          })
        );
        break;
    }
  }

  private broadcast(data: any): void {
    const message = JSON.stringify(data);

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  close(): void {
    this.clients.forEach((client) => client.close());
    this.wss.close();
  }
}
