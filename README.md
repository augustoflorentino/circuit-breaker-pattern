# Circuit Breaker Pattern

A practical implementation of the circuit breaker pattern with real-time monitoring dashboard. The circuit breaker helps prevent cascading failures in distributed systems by detecting when a service is failing and temporarily blocking requests to give it time to recover.

## What it does

This POC demonstrates how to protect your application from failing external services using the circuit breaker pattern. It includes:

- Three-state circuit breaker (CLOSED, OPEN, HALF_OPEN)
- Real-time WebSocket dashboard
- Simulated external APIs with configurable failure rates
- Automatic recovery with smart testing
- Visual metrics and event tracking

## Why use a circuit breaker?

In microservices and systems that depend on external APIs, a single failing service can bring down your entire application. The circuit breaker pattern solves this by:

- Failing fast when a service is down (instead of waiting for timeouts)
- Giving failing services time to recover
- Automatically testing recovery
- Preventing wasted resources on dead services

## How it works

The circuit breaker has three states:

**CLOSED** (normal)
- Requests go through normally
- Failures are counted
- Opens circuit after too many failures

**OPEN** (failing fast)
- All requests fail immediately
- No calls to the failing service
- After a timeout, transitions to HALF_OPEN

**HALF_OPEN** (testing recovery)
- Limited requests allowed through
- If successful, closes the circuit
- Any failure opens it again

## Tech Stack

- Node.js 18+ with TypeScript
- Express for REST API
- WebSocket for real-time updates
- Vanilla JS + Tailwind for dashboard
- Docker for containerization
- Jest for testing

## Quick Start

```bash
# Start with Docker
docker-compose up -d

# Open dashboard
http://localhost:3000
```

The dashboard shows 4 simulated services with different failure rates. Try calling them to see the circuit breaker in action.

## Local Development

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend
cd frontend
# Just open index.html in your browser
# Or use any static server
python3 -m http.server 3000
```

## Configuration

Environment variables (see `backend/.env.example`):

```env
PORT=3001
FAILURE_THRESHOLD=5        # Failures before opening
SUCCESS_THRESHOLD=2        # Successes to close from half-open
TIMEOUT_MS=5000           # Request timeout
RESET_TIMEOUT_MS=60000    # Time before trying again
```

## API Examples

Call a protected service:
```bash
curl -X POST http://localhost:3001/api/call/payment-api \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "/data"}'
```

Get metrics:
```bash
curl http://localhost:3001/api/metrics
```

Reset a circuit breaker:
```bash
curl -X POST http://localhost:3001/api/reset/payment-api
```

Change failure rate:
```bash
curl -X POST http://localhost:3001/api/config/analytics-api \
  -H "Content-Type: application/json" \
  -d '{"failureRate": 0.8}'
```

Trigger circuit opening:
```bash
for i in {1..10}; do
  curl -X POST http://localhost:3001/api/call/analytics-api \
    -H "Content-Type: application/json" \
    -d '{"endpoint": "/data"}'
done
```

Watch the dashboard to see the circuit open in real-time!

## Testing

```bash
cd backend
npm test
```

## Project Structure

```
circuit-breaker-pattern/
├── backend/
│   ├── src/
│   │   ├── circuit-breaker/
│   │   │   ├── circuit-breaker.ts           # Core logic
│   │   │   └── circuit-breaker-manager.ts   # Multi-breaker management
│   │   ├── metrics/
│   │   │   ├── metrics-collector.ts         # Event collection
│   │   │   └── websocket-server.ts          # Real-time updates
│   │   ├── demo-services/
│   │   │   └── external-api-simulator.ts    # Mock APIs
│   │   └── app.ts
│   └── tests/
└── frontend/
    └── index.html                            # Dashboard
```

## Dashboard Features

- Live service status (color-coded by state)
- Request metrics (total, success, failures)
- Call service buttons
- Reset circuit breaker buttons
- Real-time event stream
- Connection status indicator

## Use Cases

This pattern is useful for:

- Microservices communicating with each other
- Third-party API integrations
- Database connections
- Any remote service that might fail

## Limitations

- In production, you need centralized state (Redis) for multiple instances
- Thresholds need tuning based on your traffic
- May open unnecessarily during temporary spikes
- Reset timeout might need adjustment per service

## Credits

Built by [Augusto Florentino](https://augustoflorentino.com)

## License

MIT
