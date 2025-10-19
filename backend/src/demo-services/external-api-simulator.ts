import axios from 'axios';
import { logger } from '../common/logger';

export interface ApiSimulatorConfig {
  name: string;
  baseUrl: string;
  failureRate: number;
  avgResponseTime: number;
}

export class ExternalApiSimulator {
  private failureRate: number;
  private avgResponseTime: number;

  constructor(private config: ApiSimulatorConfig) {
    this.failureRate = config.failureRate;
    this.avgResponseTime = config.avgResponseTime;
  }

  async call(endpoint: string): Promise<any> {
    await this.simulateDelay();

    if (this.shouldFail()) {
      throw new Error(`API ${this.config.name} failed: ${endpoint}`);
    }

    return {
      service: this.config.name,
      endpoint,
      data: { message: 'Success', timestamp: Date.now() },
    };
  }

  private async simulateDelay(): Promise<void> {
    const variance = this.avgResponseTime * 0.3;
    const delay =
      this.avgResponseTime + (Math.random() * variance * 2 - variance);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  private shouldFail(): boolean {
    return Math.random() < this.failureRate;
  }

  setFailureRate(rate: number): void {
    this.failureRate = Math.max(0, Math.min(1, rate));
    logger.info('Failure rate updated', {
      service: this.config.name,
      failureRate: this.failureRate,
    });
  }

  setAvgResponseTime(time: number): void {
    this.avgResponseTime = Math.max(0, time);
    logger.info('Response time updated', {
      service: this.config.name,
      avgResponseTime: this.avgResponseTime,
    });
  }

  getName(): string {
    return this.config.name;
  }
}

export class DemoServicesFactory {
  static createServices(): Map<string, ExternalApiSimulator> {
    const services = new Map<string, ExternalApiSimulator>();

    services.set(
      'payment-api',
      new ExternalApiSimulator({
        name: 'payment-api',
        baseUrl: 'https://payment-service.example.com',
        failureRate: 0.3,
        avgResponseTime: 1000,
      })
    );

    services.set(
      'inventory-api',
      new ExternalApiSimulator({
        name: 'inventory-api',
        baseUrl: 'https://inventory-service.example.com',
        failureRate: 0.1,
        avgResponseTime: 500,
      })
    );

    services.set(
      'notification-api',
      new ExternalApiSimulator({
        name: 'notification-api',
        baseUrl: 'https://notification-service.example.com',
        failureRate: 0.05,
        avgResponseTime: 300,
      })
    );

    services.set(
      'analytics-api',
      new ExternalApiSimulator({
        name: 'analytics-api',
        baseUrl: 'https://analytics-service.example.com',
        failureRate: 0.5,
        avgResponseTime: 2000,
      })
    );

    return services;
  }
}
