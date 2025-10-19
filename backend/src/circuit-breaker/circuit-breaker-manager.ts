import { CircuitBreaker, CircuitBreakerConfig } from './circuit-breaker';
import { logger } from '../common/logger';

export class CircuitBreakerManager {
  private breakers: Map<string, CircuitBreaker> = new Map();
  private defaultConfig: Omit<CircuitBreakerConfig, 'name'>;

  constructor(defaultConfig?: Partial<CircuitBreakerConfig>) {
    this.defaultConfig = {
      failureThreshold: parseInt(process.env.FAILURE_THRESHOLD || '5'),
      successThreshold: parseInt(process.env.SUCCESS_THRESHOLD || '2'),
      timeout: parseInt(process.env.TIMEOUT_MS || '5000'),
      resetTimeout: parseInt(process.env.RESET_TIMEOUT_MS || '60000'),
      ...defaultConfig,
    };
  }

  getBreaker(name: string, config?: Partial<CircuitBreakerConfig>): CircuitBreaker {
    if (!this.breakers.has(name)) {
      const breakerConfig: CircuitBreakerConfig = {
        ...this.defaultConfig,
        ...config,
        name,
      };

      const breaker = new CircuitBreaker(breakerConfig);
      this.breakers.set(name, breaker);

      logger.info('Circuit breaker registered', { name });
    }

    return this.breakers.get(name)!;
  }

  getAllBreakers(): CircuitBreaker[] {
    return Array.from(this.breakers.values());
  }

  getBreakerByName(name: string): CircuitBreaker | undefined {
    return this.breakers.get(name);
  }

  getAllMetrics() {
    const metrics: Record<string, any> = {};

    for (const [name, breaker] of this.breakers) {
      metrics[name] = breaker.getMetrics();
    }

    return metrics;
  }

  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
    logger.info('All circuit breakers reset');
  }

  reset(name: string): void {
    const breaker = this.breakers.get(name);
    if (breaker) {
      breaker.reset();
    }
  }
}
