import { EventEmitter } from 'events';
import { CircuitBreaker, CircuitBreakerMetrics } from '../circuit-breaker/circuit-breaker';

export interface MetricsEvent {
  timestamp: number;
  breakerName: string;
  type: 'success' | 'failure' | 'rejected' | 'stateChange' | 'reset';
  metrics: CircuitBreakerMetrics;
  details?: any;
}

export class MetricsCollector extends EventEmitter {
  private events: MetricsEvent[] = [];
  private maxEvents = 1000;

  subscribe(breaker: CircuitBreaker): void {
    const breakerName = breaker.getName();

    breaker.on('success', (metrics) => {
      this.recordEvent({
        timestamp: Date.now(),
        breakerName,
        type: 'success',
        metrics,
      });
    });

    breaker.on('failure', ({ metrics, error }) => {
      this.recordEvent({
        timestamp: Date.now(),
        breakerName,
        type: 'failure',
        metrics,
        details: { error: error.message },
      });
    });

    breaker.on('rejected', (metrics) => {
      this.recordEvent({
        timestamp: Date.now(),
        breakerName,
        type: 'rejected',
        metrics,
      });
    });

    breaker.on('stateChange', ({ oldState, newState, metrics }) => {
      this.recordEvent({
        timestamp: Date.now(),
        breakerName,
        type: 'stateChange',
        metrics,
        details: { oldState, newState },
      });
    });

    breaker.on('reset', (metrics) => {
      this.recordEvent({
        timestamp: Date.now(),
        breakerName,
        type: 'reset',
        metrics,
      });
    });
  }

  private recordEvent(event: MetricsEvent): void {
    this.events.push(event);

    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }

    this.emit('event', event);
  }

  getRecentEvents(limit = 100): MetricsEvent[] {
    return this.events.slice(-limit);
  }

  getBreakerEvents(breakerName: string, limit = 100): MetricsEvent[] {
    return this.events
      .filter((e) => e.breakerName === breakerName)
      .slice(-limit);
  }

  clearEvents(): void {
    this.events = [];
  }

  getStatistics() {
    const stats: Record<string, any> = {};

    for (const event of this.events) {
      if (!stats[event.breakerName]) {
        stats[event.breakerName] = {
          successCount: 0,
          failureCount: 0,
          rejectedCount: 0,
          stateChanges: 0,
        };
      }

      const breakerStats = stats[event.breakerName];

      switch (event.type) {
        case 'success':
          breakerStats.successCount++;
          break;
        case 'failure':
          breakerStats.failureCount++;
          break;
        case 'rejected':
          breakerStats.rejectedCount++;
          break;
        case 'stateChange':
          breakerStats.stateChanges++;
          break;
      }
    }

    return stats;
  }
}
