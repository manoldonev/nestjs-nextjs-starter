# System Overview

**Source of Truth for:** System architecture, data flow, service boundaries
**Last Updated:** 2026-12-31
**Related:** [ADR-001](adr/0001-tech-stack.md), [ADR-002](adr/0002-postgres-and-deployment.md), [ADR-004](adr/0004-website-on-vercel.md)

> If updating system architecture, update HERE ONLY.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Client                              │
│                    (Browser/Mobile)                         │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Next.js Frontend                         │
│                      (Port 3001)                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Server       │  │ Client       │  │ Security     │      │
│  │ Components   │  │ Components   │  │ headers/CSP  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    NestJS Backend                           │
│                      (Port 3000)                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Controllers  │  │ Services     │  │ Config       │      │
│  │ (HTTP)       │  │ (Business)   │  │ (Env)        │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Infrastructure                          │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │ Redis        │  │ Postgres     │                        │
│  │ (Optional)   │  │ (Drizzle)    │                        │
│  └──────────────┘  └──────────────┘                        │
└─────────────────────────────────────────────────────────────┘
```

---

## Monorepo Structure

```
nestjs-nextjs-starter/
├── apps/
│   ├── api/                 # NestJS backend (Dockerfile for Render)
│   │   └── src/
│   │       ├── config/      # Configuration module + env validation
│   │       ├── database/    # Global Drizzle provider
│   │       ├── health/      # /api/health, /api/health/live
│   │       ├── notes/       # Example CRUD module
│   │       ├── security/    # app-security.ts (origin lock, helmet, CORS, validation, Swagger), throttling
│   │       ├── main.ts      # Bootstrap
│   │       ├── app.module.ts
│   │       ├── app.controller.ts
│   │       └── app.service.ts
│   │
│   └── web/                 # Next.js frontend (Vercel)
│       └── src/
│           └── app/         # App Router pages
│
├── packages/
│   └── db/                  # Drizzle schema, migrations, typed client
│
├── services/                # External microservices (create when needed - see below)
│
├── .claude/                 # Claude Code settings and rules
├── docs/                    # Architecture, security, decisions
├── infra/                   # Terraform files for the settings of Cloudflare and Vercel (optional, DEPLOY.md step 13)
├── scripts/                 # Development scripts and the steps of a deploy
├── docker-compose.yml       # Local infrastructure
└── package.json            # Root workspace config
```

---

## Data Flow

### Request Flow

1. Client makes request to Next.js (port 3001)
2. Next.js renders the page; the browser calls the NestJS API directly
   (`NEXT_PUBLIC_API_URL`, allowed by the API's `CORS_ORIGINS`)
3. NestJS processes request through:
   - Controller (HTTP handling, validation)
   - Service (business logic)
   - External services (database, cache, etc.)
4. Response flows back through the stack

### API Design

- **Base URL:** `/api`
- **Documentation:** `/api/docs` (Swagger)
- **Health Check:** `/api/health` (liveness + database ping, 503 when the database is down); `/api/health/live` (liveness only)

---

## The Way of a Deploy

The two pictures are in [DEPLOY.md](../DEPLOY.md): [what runs](../DEPLOY.md#what-you-end-up-with) and [the way of each merge](../DEPLOY.md#step-10-first-deploy-15-minutes). The parts:

| Part                                                       | What it does                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`, job `deploy`                   | Calls the Deploy workflow for a push to `main`, after green checks, while `DEPLOY_ENABLED` is `true`          |
| `scripts/what-ships.mjs`                                   | Asks the live API for its commit, compares the files, and says whether the API ships                          |
| `scripts/refuse-old-run.mjs`                               | Stops a run whose commit is older than the live one                                                           |
| `scripts/deploy-api.mjs`                                   | Calls the deploy hook of Render, and waits until Render says that the new version runs                        |
| `scripts/may-go-live.mjs`, job "The website may go live"   | Is green only when each part before it arrived. It always runs, because Vercel takes a skipped check as green |
| `infra/vercel/checks.tf`, or the same setting made by hand | Vercel gives a new version the domain only when that job is green                                             |

`scripts/deploy-chain.test.mjs` holds the names and the conditions of these parts together.

---

## Key Design Decisions

1. **Separation of Concerns**: NestJS handles API, Next.js handles UI
2. **Type Safety**: Full TypeScript across the stack
3. **API-First**: Backend designed as standalone API
4. **Separate Origins**: the web app runs on Vercel, the API on Render behind Cloudflare. One chain deploys both; see [ADR-004](adr/0004-website-on-vercel.md)

---

## Adding Shared Packages

When you need to share code between apps, create packages in `packages/`.

### When to Create a Package

| Scenario                         | Create Package?       |
| -------------------------------- | --------------------- |
| Types shared between API and Web | Yes - `packages/core` |
| Database schema and queries      | Yes - `packages/db`   |
| Shared React components          | Yes - `packages/ui`   |
| Code only used in one app        | No - keep in app      |
| Third-party wrapper used once    | No - keep in app      |

### Creating a New Package

1. Create directory structure:

```bash
mkdir -p packages/core/src
```

2. Create `packages/core/package.json`:

```json
{
  "name": "@starter/core",
  "version": "0.1.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "build": "tsup src/index.ts --format cjs,esm --dts",
    "type-check": "tsc --noEmit"
  }
}
```

3. Create `packages/core/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```

4. Update root `package.json` workspaces:

```json
{
  "workspaces": ["apps/*", "packages/*"]
}
```

5. Add path aliases to consuming apps' `tsconfig.json`:

```json
{
  "paths": {
    "@starter/core": ["../../packages/core/src"]
  }
}
```

6. Import in apps:

```typescript
import { MyType } from '@starter/core';
```

### Common Package Types

| Package | Purpose                  | Example Contents                    |
| ------- | ------------------------ | ----------------------------------- |
| `core`  | Shared types & utilities | Types, Zod schemas, date utils      |
| `db`    | Database layer           | Drizzle schema, queries, migrations |
| `ui`    | React components         | Buttons, forms, layout components   |

---

## Adding External Services

For CPU-intensive tasks, ML models, or non-Node.js code, create services in `services/`.

### When to Create a Service

| Scenario                              | Create Service?  |
| ------------------------------------- | ---------------- |
| Python ML model (XGBoost, PyTorch)    | Yes              |
| Rust for performance-critical code    | Yes              |
| Heavy computation that blocks Node.js | Yes              |
| Simple async task                     | No - use BullMQ  |
| Code that can run in Node.js          | No - keep in API |

### Service Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    NestJS Backend                           │
│                      (Port 3000)                            │
│  ┌──────────────┐                                          │
│  │ Service      │─────► HTTP/gRPC ─────┐                   │
│  │ Client       │                      │                   │
│  └──────────────┘                      ▼                   │
└────────────────────────────────────────│───────────────────┘
                                         │
                    ┌────────────────────┴────────────────────┐
                    │                                         │
          ┌─────────▼─────────┐                 ┌─────────────▼─────────┐
          │   Python Service  │                 │    Rust Service       │
          │    (Port 8001)    │                 │     (Port 8002)       │
          │  ┌─────────────┐  │                 │  ┌─────────────────┐  │
          │  │ FastAPI     │  │                 │  │ Axum/Actix      │  │
          │  │ XGBoost     │  │                 │  │ Performance     │  │
          │  │ NumPy       │  │                 │  │ Critical        │  │
          │  └─────────────┘  │                 │  └─────────────────┘  │
          └───────────────────┘                 └───────────────────────┘
```

### Creating a Python Service

1. Create directory structure:

```bash
mkdir -p services/ml-service
```

2. Create `services/ml-service/main.py`:

```python
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()

class PredictRequest(BaseModel):
    features: list[float]

@app.get("/")
def health():
    return {"status": "ok"}

@app.post("/predict")
def predict(request: PredictRequest):
    # Your ML logic here
    return {"prediction": 0.5}
```

3. Create `services/ml-service/Dockerfile`:

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
```

4. Add to `docker-compose.yml`:

```yaml
services:
  ml-service:
    build: ./services/ml-service
    ports:
      - '8001:8001'
    healthcheck:
      test: ['CMD', 'curl', '-f', 'http://localhost:8001/']
```

5. Call from NestJS:

```typescript
@Injectable()
export class MlService {
  private readonly baseUrl =
    process.env.ML_SERVICE_URL || 'http://localhost:8001';

  async predict(features: number[]): Promise<number> {
    const response = await fetch(`${this.baseUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features }),
    });
    const data = await response.json();
    return data.prediction;
  }
}
```

### Creating a Rust Service

1. Create with Cargo:

```bash
cd services
cargo new rust-service
```

2. Use Axum or Actix-web for HTTP
3. Containerize with multi-stage Dockerfile
4. Follow same docker-compose pattern

### Service Best Practices

- **Health checks**: Every service exposes `GET /` for health
- **Structured logging**: JSON logs for aggregation
- **Graceful shutdown**: Handle SIGTERM properly
- **Timeouts**: Set client-side timeouts in NestJS
- **Retries**: Implement retry logic for transient failures
- **Circuit breaker**: Consider for critical paths

---

**Last Updated:** January 2026
