# System Overview

Read this when you need to know which part does what, where code belongs, or how to add a package or a service. If the architecture changes, update it here only.

| To do or to know                                             | Read                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What runs, on which port; Redis, Postgres                    | [Architecture](#architecture)                                                                                                                                                                                                    |
| In which folder something is, or belongs                     | [Monorepo Structure](#monorepo-structure)                                                                                                                                                                                        |
| How a request travels, `NEXT_PUBLIC_API_URL`, `CORS_ORIGINS` | [Request Flow](#request-flow)                                                                                                                                                                                                    |
| Base URL, Swagger, health check                              | [API Design](#api-design)                                                                                                                                                                                                        |
| Which script or job does what in a deploy                    | [The Way of a Deploy](#the-way-of-a-deploy)                                                                                                                                                                                      |
| How to deploy, step by step                                  | [DEPLOY.md](../DEPLOY.md)                                                                                                                                                                                                        |
| Share code between the API and the web app, `packages/`      | [Adding Shared Packages](#adding-shared-packages)                                                                                                                                                                                |
| Add Python, Rust or heavy computation, `services/`           | [Adding External Services](#adding-external-services)                                                                                                                                                                            |
| Why it is built so                                           | [Key Design Decisions](#key-design-decisions), [ADR-001](adr/0001-tech-stack.md) (stack), [ADR-002](adr/0002-postgres-and-deployment.md) (Postgres and deployment), [ADR-004](adr/0004-website-on-vercel.md) (website on Vercel) |
| Security rules and protections                               | [security.md](security.md)                                                                                                                                                                                                       |

## Architecture

```
Browser
   │
   ├── Next.js web app (port 3001): pages, security headers and CSP
   │
   └── NestJS API (port 3000): controllers (HTTP), services (business), config (env)
          │
          ▼
       Postgres (Drizzle), Redis (optional)
```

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

## Data Flow

### Request Flow

1. Client makes request to Next.js (port 3001)
2. Next.js renders the page; the browser calls the NestJS API directly (`NEXT_PUBLIC_API_URL`, allowed by the API's `CORS_ORIGINS`)
3. NestJS processes request through:
   - Controller (HTTP handling, validation)
   - Service (business logic)
   - External services (database, cache, etc.)
4. Response flows back through the stack

### API Design

- **Base URL:** `/api`
- **Documentation:** `/api/docs` (Swagger)
- **Health Check:** `/api/health` (liveness + database ping, 503 when the database is down); `/api/health/live` (liveness only)

## The Way of a Deploy

[DEPLOY.md](../DEPLOY.md#what-you-end-up-with) has a picture of what runs. [release.md](deploy/release.md#step-10-first-deploy-15-minutes) has the steps, and what to do after a red run. The parts of a deploy:

| Part                                                       | What it does                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`, job `deploy`                   | Calls the Deploy workflow for a push to `main`, after green checks, while `DEPLOY_ENABLED` is `true`          |
| `scripts/what-ships.mjs`                                   | Asks the live API for its commit, compares the files, and says whether the API ships                          |
| `scripts/refuse-old-run.mjs`                               | Stops a run whose commit is older than the live one                                                           |
| `scripts/deploy-api.mjs`                                   | Calls the deploy hook of Render, and waits until Render says that the new version runs                        |
| `scripts/may-go-live.mjs`, job "The website may go live"   | Is green only when each part before it arrived. It always runs, because Vercel takes a skipped check as green |
| `infra/vercel/checks.tf`, or the same setting made by hand | Vercel gives a new version the domain only when that job is green                                             |

`scripts/deploy-chain.test.mjs` holds the names and the conditions of these parts together.

## Key Design Decisions

1. **Separation of Concerns**: NestJS handles API, Next.js handles UI
2. **Type Safety**: Full TypeScript across the stack
3. **API-First**: Backend designed as standalone API
4. **Separate Origins**: the web app runs on Vercel, the API on Render behind Cloudflare. One chain deploys both; see [ADR-004](adr/0004-website-on-vercel.md)

## Adding Shared Packages

When you need to share code between apps, create packages in `packages/`.

### When to Create a Package

| Scenario                         | Create Package?          |
| -------------------------------- | ------------------------ |
| Types shared between API and Web | Yes - `packages/core`    |
| Database schema and queries      | It exists: `packages/db` |
| Shared React components          | Yes - `packages/ui`      |
| Code only used in one app        | No - keep in app         |
| Third-party wrapper used once    | No - keep in app         |

### Creating a New Package

`packages/db` is the model. The root `package.json` has the workspace `packages/*` already.

1. Create `packages/core/src/index.ts`. It exports what the apps use.
2. Copy `packages/db/package.json` to `packages/core/package.json`. Name it `@starter/core`. Keep `private`, `main`, `types`, `exports` (all three point to `./dist`) and the scripts `build`, `type-check` and `test`. Remove the scripts of the database and the dependencies that `core` does not use.
3. Copy the three `tsconfig` files of `packages/db`. Remove `drizzle.config.ts`, `src/migrate.ts` and `src/seed.ts` from their lists.
4. Add `"@starter/core": "workspace:^"` to the `dependencies` of each app that uses it, and run `yarn install`.
5. Build it before the apps. `dist` is not in git, so each place that builds an app must build the package first:
   - Local work and CI: add it to `packages:build` in the root `package.json`. `dev:web` does not run that script, so put `yarn packages:build && ` before it when the web app uses the package.
   - The API uses it: do in `apps/api/Dockerfile` for it what each line with `packages/db` or `@starter/db` does.
   - The web app uses it: put `yarn workspace @starter/core build && ` before `yarn build` in the `buildCommand` of `apps/web/vercel.json`. CI does not show it when this is missing: only the build at Vercel fails, and the website stays on the old version.
6. A deploy needs no change: `scripts/what-ships.mjs` ships the API and the website for every package.
7. Import it: `import { MyType } from '@starter/core';`

### Common Package Types

| Package | Purpose                  | Example Contents                    |
| ------- | ------------------------ | ----------------------------------- |
| `core`  | Shared types & utilities | Types, Zod schemas, date utils      |
| `db`    | Database layer           | Drizzle schema, queries, migrations |
| `ui`    | React components         | Buttons, forms, layout components   |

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

A service client in the NestJS backend (port 3000) calls each service over HTTP/gRPC:

| Service        | Port | Built with, for example                   |
| -------------- | ---- | ----------------------------------------- |
| Python Service | 8001 | FastAPI, XGBoost, NumPy                   |
| Rust Service   | 8002 | Axum/Actix, for performance-critical code |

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
  // mlServiceUrl is a new getter in apps/api/src/config/app.config.loader.ts:
  // getEnvVar('ML_SERVICE_URL', 'http://localhost:8001'). Add the variable to
  // envValidation.ts and .env.template too.
  constructor(
    @Inject(AppConfigServiceKey) private readonly config: AppConfigService
  ) {}

  async predict(features: number[]): Promise<number> {
    const response = await fetch(`${this.config.mlServiceUrl}/predict`, {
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
