import dotenv from 'dotenv';
import { createServer } from 'http';
import { app, breakerManager, metricsCollector } from './app';
import { MetricsWebSocketServer } from './metrics/websocket-server';
import { logger } from './common/logger';

dotenv.config();

const PORT = process.env.PORT || 3001;

const server = createServer(app);

new MetricsWebSocketServer(server, metricsCollector, breakerManager);

server.listen(PORT, () => {
  logger.info(`Circuit Breaker server started on port ${PORT}`);
  logger.info(`WebSocket server available at ws://localhost:${PORT}/ws`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  server.close(() => logger.info('HTTP server closed'));
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down');
  server.close(() => logger.info('HTTP server closed'));
  process.exit(0);
});
