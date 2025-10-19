import { CircuitBreaker } from '../src/circuit-breaker/circuit-breaker';

describe('CircuitBreaker', () => {
  let breaker: CircuitBreaker;

  beforeEach(() => {
    breaker = new CircuitBreaker({
      name: 'test-breaker',
      failureThreshold: 3,
      successThreshold: 2,
      timeout: 1000,
      resetTimeout: 5000,
    });
  });

  describe('CLOSED state', () => {
    it('should allow requests in CLOSED state', async () => {
      const result = await breaker.execute(async () => 'success');
      expect(result).toBe('success');
      expect(breaker.getState()).toBe('CLOSED');
    });

    it('should transition to OPEN after threshold failures', async () => {
      const failingFn = async () => {
        throw new Error('Failed');
      };

      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(failingFn);
        } catch (error) {
        }
      }

      expect(breaker.getState()).toBe('OPEN');
    });
  });

  describe('OPEN state', () => {
    beforeEach(async () => {
      const failingFn = async () => {
        throw new Error('Failed');
      };

      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(failingFn);
        } catch (error) {
        }
      }
    });

    it('should reject requests immediately in OPEN state', async () => {
      await expect(breaker.execute(async () => 'success')).rejects.toThrow(
        'Circuit breaker is OPEN'
      );
    });

    it('should transition to HALF_OPEN after reset timeout', async () => {
      await new Promise((resolve) => setTimeout(resolve, 5100));

      await breaker.execute(async () => 'success');

      expect(breaker.getState()).toBe('HALF_OPEN');
    }, 10000);
  });

  describe('HALF_OPEN state', () => {
    beforeEach(async () => {
      const failingFn = async () => {
        throw new Error('Failed');
      };

      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(failingFn);
        } catch (error) {
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 5100));
    });

    it('should transition to CLOSED after success threshold', async () => {
      await breaker.execute(async () => 'success');
      await breaker.execute(async () => 'success');

      expect(breaker.getState()).toBe('CLOSED');
    }, 10000);

    it('should transition to OPEN on failure in HALF_OPEN', async () => {
      try {
        await breaker.execute(async () => {
          throw new Error('Failed');
        });
      } catch (error) {
      }

      expect(breaker.getState()).toBe('OPEN');
    }, 10000);
  });

  describe('metrics', () => {
    it('should track success and failure counts', async () => {
      await breaker.execute(async () => 'success');

      try {
        await breaker.execute(async () => {
          throw new Error('Failed');
        });
      } catch (error) {
      }

      const metrics = breaker.getMetrics();

      expect(metrics.successCount).toBe(1);
      expect(metrics.failureCount).toBe(1);
      expect(metrics.totalRequests).toBe(2);
    });
  });

  describe('reset', () => {
    it('should reset breaker to initial state', async () => {
      try {
        await breaker.execute(async () => {
          throw new Error('Failed');
        });
      } catch (error) {
      }

      breaker.reset();

      const metrics = breaker.getMetrics();

      expect(breaker.getState()).toBe('CLOSED');
      expect(metrics.totalRequests).toBe(0);
      expect(metrics.failureCount).toBe(0);
    });
  });

  describe('timeout', () => {
    it('should timeout long-running requests', async () => {
      const slowFn = async () => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return 'success';
      };

      await expect(breaker.execute(slowFn)).rejects.toThrow('Request timeout');
    });
  });
});
