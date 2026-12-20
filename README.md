# NestJS + Next.js Starter

Full-stack monorepo template: NestJS API, Next.js web app, Postgres, and a free-tier deployment path behind Cloudflare.

## Start an app over the holidays

You need Node.js 24 (`nvm use` reads `.nvmrc`), Docker Desktop, and Git.

```bash
corepack enable                  # turns on the Yarn version this repo pins
yarn install
cp .env.template .env
yarn docker:up && yarn db:migrate && yarn db:seed
yarn dev
```

Open http://localhost:3001 (web), http://localhost:3000/api/health (API), http://localhost:3000/api/docs (API docs).

When you are ready to put it online, follow **[DEPLOY.md](./DEPLOY.md)**: one path, step by step, no prior ops knowledge needed.

## Features

- **NestJS 11** API: Swagger, validation, helmet, rate limiting, CORS from env, health checks, origin lock for Cloudflare
- **Next.js 16 + React 19** web app with Tailwind CSS 4 and security headers; builds for Cloudflare Workers via [vinext](https://vinext.dev/)
- **Postgres 17 + Drizzle ORM** in `packages/db`: schema, SQL migrations, seed, typed client
- **Yarn 4 workspaces**, TypeScript 5.9, ESLint 9, Prettier
- **CI**: lint, type-check, test, build, migration check, Docker build, gitleaks, CodeQL, Dependabot
- **Deploy**: Cloudflare (web + edge security), Render (API), Neon (database), GitHub Actions

## Project Structure

```
.
├── apps/
│   ├── api/          # NestJS backend (port 3000), Dockerfile
│   └── web/          # Next.js frontend (port 3001)
├── packages/
│   └── db/           # Drizzle schema, migrations, client
├── scripts/          # docker.sh, deploy-check.sh
├── render.yaml       # Render blueprint for the API
├── DEPLOY.md         # Production setup
└── docker-compose.yml
```

## Commands

| Command             | Description                                        |
| ------------------- | -------------------------------------------------- |
| `yarn dev`          | Start API and web in development                   |
| `yarn build`        | Build all workspaces                               |
| `yarn lint`         | ESLint                                             |
| `yarn type-check`   | TypeScript                                         |
| `yarn test`         | Unit tests (no database needed)                    |
| `yarn format`       | Prettier                                           |
| `yarn docker:up`    | Start Postgres (`yarn docker:up redis` adds Redis) |
| `yarn docker:down`  | Stop Docker services                               |
| `yarn db:generate`  | Create a migration after editing the schema        |
| `yarn db:migrate`   | Apply migrations                                   |
| `yarn db:seed`      | Insert example rows                                |
| `yarn deploy:check` | Check a live deployment (see DEPLOY.md)            |

## Documentation

- [DEPLOY.md](./DEPLOY.md) - Production deployment
- [CLAUDE.md](./CLAUDE.md) - AI assistant guide
- [.cursor/README.md](./.cursor/README.md) - Documentation constitution
- [.context/INDEX.md](./.context/INDEX.md) - Full documentation index

## License

MIT
