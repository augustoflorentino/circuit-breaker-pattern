import express, { Request, Response } from 'express';
import cors from 'cors';
import { CircuitBreakerManager } from './circuit-breaker/circuit-breaker-manager';
import { MetricsCollector } from './metrics/metrics-collector';
import { DemoServicesFactory, ExternalApiSimulator } from './demo-services/external-api-simulator';
import { logger } from './common/logger';

const app = express();

app.use(cors());
app.use(express.json());

const breakerManager = new CircuitBreakerManager();
const metricsCollector = new MetricsCollector();

const demoServices = DemoServicesFactory.createServices();

for (const service of demoServices.values()) {
  const breaker = breakerManager.getBreaker(service.getName());
  metricsCollector.subscribe(breaker);
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.post('/api/call/:serviceName', async (req: Request, res: Response) => {
  try {
    const { serviceName } = req.params;
    const { endpoint = '/data' } = req.body;

    const service = demoServices.get(serviceName);

    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const breaker = breakerManager.getBreaker(serviceName);

    const result = await breaker.execute(async () => {
      return await service.call(endpoint);
    });

    res.json({
      success: true,
      result,
      metrics: breaker.getMetrics(),
    });
  } catch (error: any) {
    const { serviceName } = req.params;
    const breaker = breakerManager.getBreaker(serviceName);

    res.status(error.message.includes('OPEN') ? 503 : 500).json({
      success: false,
      error: error.message,
      metrics: breaker.getMetrics(),
    });
  }
});

app.get('/api/services', (_req: Request, res: Response) => {
  const services = Array.from(demoServices.values()).map((service) => ({
    name: service.getName(),
    metrics: breakerManager.getBreaker(service.getName()).getMetrics(),
  }));

  res.json(services);
});

app.get('/api/metrics', (_req: Request, res: Response) => {
  res.json(breakerManager.getAllMetrics());
});

app.get('/api/metrics/:serviceName', (req: Request, res: Response) => {
  const { serviceName } = req.params;
  const breaker = breakerManager.getBreakerByName(serviceName);

  if (!breaker) {
    return res.status(404).json({ error: 'Service not found' });
  }

  res.json(breaker.getMetrics());
});

app.get('/api/events', (_req: Request, res: Response) => {
  const { limit } = _req.query;
  const events = metricsCollector.getRecentEvents(
    limit ? parseInt(limit as string) : 100
  );
  res.json(events);
});

app.get('/api/events/:serviceName', (req: Request, res: Response) => {
  const { serviceName } = req.params;
  const { limit } = req.query;
  const events = metricsCollector.getBreakerEvents(
    serviceName,
    limit ? parseInt(limit as string) : 100
  );
  res.json(events);
});

app.post('/api/reset/:serviceName', (req: Request, res: Response) => {
  const { serviceName } = req.params;
  breakerManager.reset(serviceName);
  res.json({ message: `Circuit breaker ${serviceName} reset` });
});

app.post('/api/reset', (_req: Request, res: Response) => {
  breakerManager.resetAll();
  res.json({ message: 'All circuit breakers reset' });
});

app.post('/api/config/:serviceName', (req: Request, res: Response) => {
  try {
    const { serviceName } = req.params;
    const { failureRate, avgResponseTime } = req.body;

    const service = demoServices.get(serviceName);

    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (failureRate !== undefined) {
      service.setFailureRate(failureRate);
    }

    if (avgResponseTime !== undefined) {
      service.setAvgResponseTime(avgResponseTime);
    }

    res.json({ message: 'Configuration updated' });
  } catch (error: any) {
    logger.error('Failed to update config', error);
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/statistics', (_req: Request, res: Response) => {
  res.json(metricsCollector.getStatistics());
});

app.use((err: Error, _req: Request, res: Response, _next: any) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

export { app, breakerManager, metricsCollector };
