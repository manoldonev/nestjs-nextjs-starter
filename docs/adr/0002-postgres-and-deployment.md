# ADR-002: Postgres, Drizzle and the Free-Tier Deployment Path

**Status:** Accepted. [ADR-004](./0004-website-on-vercel.md) replaces the host of the website and the start of a deploy
**Date:** 2026-12-20
**Supersedes:** the version numbers and the "add a database later" stance in [ADR-001](./0001-tech-stack.md)

---

## Decision

### Versions

- Node.js 26 LTS, Yarn 4 through corepack, which Node no longer includes, TypeScript 6
- Linting: Oxlint with type-aware rules, one [config](../../.oxlintrc.json) for all workspaces, and Prettier for the format. It was ESLint 9 with the Airbnb rules until 2026-12-26. Oxlint also finds a promise that nobody awaits and an unsafe `any`, and it needs two packages.
- NestJS 12, Next.js 16 + React 19, Tailwind CSS 4 (CSS-first `@theme`, no `tailwind.config`)

### Data

- **Postgres** from day one: Postgres 18 locally (docker-compose), in CI and on Neon in production. It was 17 until 2026-12-26. 18 has a year of fixes behind it and is supported until November 2030; 19 came out only in November 2026.
- **Drizzle ORM** in `packages/db`: schema, SQL migrations, typed client. Migrations run from the deploy pipeline with the owner role; the API connects as a least-privilege role.
- Production connections require verified TLS (`buildPoolConfig` in `packages/db/src/client.ts`).
- Redis stays optional (`yarn docker:up redis`); nothing uses it yet.

### Deployment

| Piece    | Where                                                                              | Why                                                             |
| -------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Edge     | Cloudflare (proxied DNS, WAF, Access)                                              | One free security perimeter in front of everything              |
| Web      | Cloudflare Workers via vinext                                                      | Cloudflare's recommended Next.js adapter; Vercel Hobby fallback |
| API      | Render free web service (Docker)                                                   | NestJS is a long-lived Node server; Workers cannot host it      |
| Database | Neon free                                                                          | Serverless Postgres, scale to zero, no card                     |
| Deploys  | GitHub Actions on `main`, by the clock ([ADR-003](./0003-deploys-at-set-times.md)) | The API image builds, migrations run, then the API redeploys    |

- The API is **origin-locked**: in production it refuses requests without `X-Origin-Verify`, which a Cloudflare Transform Rule adds. Only `/api/health/live` is exempt, because Render's health checker calls the origin directly.
- Swagger is off in production unless `ENABLE_SWAGGER=true`, which is only set behind Cloudflare Access.

Step-by-step setup: [DEPLOY.md](../../DEPLOY.md).

---

## Consequences

- Render free sleeps after 15 idle minutes; the first request after that waits about a minute.
- vinext is beta. `yarn build` (plain `next build`) stays green so the Vercel fallback works without code changes.
- A custom domain on Cloudflare is required for the edge protections; it is the only paid item.

---

**Last Updated:** 2026-12-20
