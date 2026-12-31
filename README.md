# NestJS + Next.js Starter

A full-stack app template: a NestJS API, a Next.js web app and a Postgres database, with a free-tier path to put it online. Built to be worked on with [Claude Code](https://claude.com/claude-code).

## Start here: let Claude set it up

Open [Claude Code](https://claude.com/claude-code) in the folder where you keep projects and paste:

```text
Set me up with a new app from the template manoldonev/nestjs-nextjs-starter.

Done means:
- The app is my own GitHub repository created from the template (ask me its name and
  whether it is private or public).
- Everything it needs is installed: Git, the GitHub CLI signed in, Node 26 via fnm,
  Yarn via corepack (Node 26 no longer includes it), Docker Desktop, all dependencies,
  and the local Postgres running, migrated and seeded.
- If it is private: I have set a budget for GitHub Actions with a hard stop. Take me
  through "Set a budget" in docs/ci.md and wait until I say it is saved.
- Dependabot alerts and security updates are on: take me through "Turn on security
  updates" in docs/ci.md.
- It runs locally, and you have confirmed that the web app, the API health check and
  the API docs respond.
- second-shift is onboarded: install every plugin in .claude/second-shift.lock.json at
  user scope (never --scope project), I restart Claude Code in the app folder, then you
  run /second-shift:onboard and commit what it writes.
- Whenever I ask to deploy, you take me through DEPLOY.md, from the accounts on the
  first run to its final checks.

Ask before installing software or creating anything online. I create the accounts and
enter passwords, codes, card details and secrets myself: never ask me to paste a secret
here, and tell me exactly where each one goes.
```

## Start manually (developers)

You need Git, Node.js 26, Yarn 4 and Docker Desktop.

```bash
# Node 26 with fnm (reads .nvmrc): https://github.com/Schniz/fnm
fnm install && fnm use
npm install --global corepack@0.37.0   # Node 26 no longer includes it
corepack enable                        # turns on the Yarn version this repo pins

yarn install
cp .env.template .env
yarn docker:up && yarn db:migrate && yarn db:seed
yarn dev
```

Open http://localhost:3001 (web), http://localhost:3000/api/health (API), http://localhost:3000/api/docs (API docs). To put it online, follow **[DEPLOY.md](./DEPLOY.md)**.

Did you use this template before it moved to Postgres 18? Then your local database starts empty after you take over the change: migrate and seed it again. The old data is not deleted. It stays in the Docker volume `starter-postgres-data`, which other apps made from the older template may still use, so check that before you remove it.

Is your copy private? [Set a budget for GitHub Actions](./docs/ci.md#set-a-budget) before the first pull request: the free minutes are limited there.

Private or public: [turn on security updates](./docs/ci.md#turn-on-security-updates), so that Dependabot proposes a fix for a vulnerable npm package at once.

## Work on it with Claude Code

Open the folder in Claude Code and trust it: that registers the [second-shift](https://github.com/manoldonev/second-shift) marketplace from `.claude/settings.json`, following `stable` with auto-update. Then install its plugins once, at user scope, so every repo on your machine shares them:

```bash
for p in second-shift dev-pipeline review-toolkit intake-toolkit audit-toolkit design-toolkit; do
  claude plugin install "$p@second-shift"
done
```

Restart Claude Code, then run `/second-shift:onboard` once per app and commit what it writes; `/second-shift:doctor` checks the install any time after.

- **intake-toolkit**: `/intake-toolkit:intake` turns a rough idea or an issue into a clear, decided plan.
- **dev-pipeline**: builds a planned issue into a pull request and reviews it.
- **review-toolkit**: `/review-toolkit:review-lead` reviews any change before you merge it.
- **audit-toolkit**: a log of every action Claude took in a session.
- **design-toolkit**: checks screens against a design.

The plugins follow second-shift's `stable` release and update themselves in the background. To freeze a version, set `ref` in `.claude/settings.json` to a release tag. How Claude works in this repo: [CLAUDE.md](./CLAUDE.md).

## What's inside

- **NestJS 12** API: Swagger, validation, helmet, rate limiting, CORS from env, health checks, origin lock for Cloudflare
- **Next.js 16 + React 19** web app with Tailwind CSS 4 and security headers, deployed on Vercel
- **Postgres 18 + Drizzle ORM** in `packages/db`: schema, SQL migrations, seed, typed client
- **Yarn 4 workspaces**, TypeScript 6, Oxlint, Prettier
- **CI**: lint, type-check, test, build, migration check, Docker build, gitleaks, CodeQL (public repositories), Dependabot; built to [spend few Actions minutes](./docs/ci.md)
- **Deploy**: Vercel (web), Render (API) behind Cloudflare, Neon (database), GitHub Actions; each green merge to `main` goes live ([how it works](./DEPLOY.md#what-you-end-up-with))

```
.
├── apps/
│   ├── api/          # NestJS backend (port 3000), Dockerfile
│   └── web/          # Next.js frontend (port 3001)
├── packages/
│   └── db/           # Drizzle schema, migrations, client
├── .claude/          # Claude Code settings, rules, second-shift config
├── docs/             # Architecture, security, decisions
├── infra/            # Terraform files for the settings of Cloudflare and Vercel (optional)
├── scripts/          # docker.sh, deploy-check.sh, the steps of a deploy
├── render.yaml       # Render blueprint for the API
└── DEPLOY.md         # Production setup
```

## Commands

| Command             | Description                                        |
| ------------------- | -------------------------------------------------- |
| `yarn dev`          | Start API and web in development                   |
| `yarn build`        | Build all workspaces                               |
| `yarn lint`         | Oxlint                                             |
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

- [DEPLOY.md](./DEPLOY.md): production. It leads to the setup step by step, the way of a deploy, the limits and the daily work
- [CLAUDE.md](./CLAUDE.md): how Claude Code works in this repo
- [docs/architecture.md](./docs/architecture.md): architecture
- [docs/security.md](./docs/security.md): security baseline
- [docs/test-pyramid.md](./docs/test-pyramid.md): which test goes where
- [docs/ci.md](./docs/ci.md): what CI costs, how it saves, how to set a budget and turn on security updates
- [docs/adr/](./docs/adr/): decisions

## License

MIT
