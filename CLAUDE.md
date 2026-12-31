# CLAUDE.md

A Yarn 4 monorepo: a NestJS 12 API (`apps/api`), a Next.js 16 web app (`apps/web`) and a Drizzle + Postgres package (`packages/db`), on Node 26. Path-scoped rules for each part live in `.claude/rules/` and load when you work there.

## Commands

```bash
yarn dev              # API on 3000, web on 3001
yarn lint             # Oxlint
yarn type-check       # TypeScript
yarn test             # unit tests, no database needed
yarn build            # every workspace
yarn format           # Prettier; run it before committing
yarn db:generate      # migration from packages/db/src/schema.ts
yarn db:migrate       # apply migrations
yarn db:seed          # example rows
yarn docker:up        # local Postgres (add `redis` for Redis)
```

Always use `yarn`, never npm or pnpm. Before a commit, `yarn lint`, `yarn type-check`, `yarn test` and `yarn build` pass.

## Conventions

- Files: `<name>.controller.ts`, `<name>.service.ts`, `<name>.module.ts`, DTOs in `dto/`; web components in kebab-case.
- Names: camelCase for variables and functions, PascalCase for classes, `Dto` suffix on DTOs, no `I` prefix on interfaces, UPPER_SNAKE_CASE for true constants, `is`/`has`/`should` for booleans.
- TypeScript: explicit return types on exported functions; `unknown` instead of `any`.
- Commits: conventional commits (`feat(api): …`, `fix(web): …`).
- Tests: write the cheapest test that can prove a thing, and never repeat a check on a slower layer. Binding for plans, builds and reviews: [docs/test-pyramid.md](docs/test-pyramid.md).
- Disk: agents work in the checkout or git worktree that they were given, and they can install dependencies there. They read another branch with `git show <ref>:<path>`. When they need a second tree, for example to run two branches side by side, they make a git worktree outside the temp and scratch folders, never a copy or clone of the repo. Before they report, they remove each worktree that they made, or report its path when it holds work to keep. Copies that a shipped script or test makes are not covered. A merged or closed PR's worktree is removed at once.

## CI costs

In a private repository every Actions job costs money and rounds up to a whole minute. Before you add or change a workflow, follow the rules in [docs/ci.md](docs/ci.md#rules-for-a-new-workflow); open pull requests as drafts and mark them ready once, when they are done.

## Security

The baseline is part of the product; keep it intact:

- The API runs behind Cloudflare. In production the origin lock refuses requests without the `X-Origin-Verify` header Cloudflare adds; only `/api/health/live` is exempt.
- helmet sets a strict CSP (`default-src 'none'`); Swagger, when enabled, gets its own policy on `/api/docs` only. CORS origins come from `CORS_ORIGINS`, never `*` in production.
- Every input is validated; unknown fields are rejected.
- Secrets live only in the providers' secret stores and GitHub secrets, never in code, logs or chat.
- The deploy runs only on `main`, after each green CI, while `DEPLOY_ENABLED` is `true`. Every GitHub Action is pinned to a commit SHA.

Details: [docs/security.md](docs/security.md).

## Deploying

Web on Vercel, API on Render behind Cloudflare, Postgres on Neon, all on free plans. `scripts/deploy-check.sh` checks a live deployment.

## Documents

They are written for agents first. Each index is short and names the one file or section to read for a task. Read the index, then only that.

- [DEPLOY.md](DEPLOY.md): setup step by step, a deploy, going back, limits, Terraform, daily work
- [docs/architecture.md](docs/architecture.md): how it is built
- [docs/security.md](docs/security.md): rules for each change, protections
- [docs/ci.md](docs/ci.md): what CI costs, rules for workflows
- [docs/adr/](docs/adr/): decisions

A change of a document keeps this: one place for each fact, exact paths and commands, a file under 15 KB, and a new file gets its row in the index.

## Environment

[.env.template](.env.template) lists the local defaults; `apps/api/src/config/envValidation.ts` is the schema. Production requires `DATABASE_URL`, `ORIGIN_VERIFY_SECRET` and `CORS_ORIGINS`.

## second-shift

`.claude/settings.json` registers the second-shift marketplace when the folder is trusted; its plugins (intake, build pipeline, review, audit, design checks) are installed at user scope, never `--scope project`, follow second-shift's `stable` release and update themselves. `.claude/second-shift.config.json` holds the commands the pipeline runs. Check the install with `/second-shift:doctor`.

- Toolkit consent + inventory: .claude/SECOND-SHIFT.md
