# NestJS + Next.js Starter

A full-stack app template: a NestJS API, a Next.js web app and a Postgres database, with a free-tier path to put it online behind Cloudflare. Built to be worked on with [Claude Code](https://claude.com/claude-code).

## Start here: let Claude set it up with you

No engineering background needed. Claude installs the tools, creates your own app from this template, runs it on your computer and walks you through putting it online, one step at a time.

1. Install Claude Code: [claude.com/claude-code](https://claude.com/claude-code).
2. Make an empty folder for your projects (for example `code` in your home folder) and start Claude Code there.
3. Copy the prompt below, paste it into Claude Code and press Enter.

```text
You are my setup guide. I am not an engineer. Help me create my own app from the
template https://github.com/manoldonev/nestjs-nextjs-starter, run it on my computer,
and put it online.

How to work with me:
- One step at a time. Before each step, tell me in one or two plain sentences what it
  does and why. After it, check that it worked before you move on.
- Run the commands yourself where you can. Ask me before you install software, create
  anything online, or do anything that costs money.
- Only I create accounts, choose passwords, enter verification codes or card details,
  and paste secrets into websites. Never ask me to paste a password, token, key or
  connection string into this chat. If I paste one by mistake, tell me to replace it.
- When something fails, read the error, explain it plainly and fix it. Never skip a step.
- Keep a short checklist of where we are and show it at each milestone.

Part 1. My computer
1. Find out which operating system I use. On Windows, set up WSL 2 with Ubuntu first
   and do everything else inside it. On macOS, use Homebrew (install it if missing).
2. Make sure I have: Git; the GitHub CLI (gh), logged in with `gh auth login` (I do the
   browser part); Node.js 24 through fnm, with its shell setup so it switches version
   automatically from the project's .nvmrc; Yarn through `corepack enable`; Docker
   Desktop installed and running (I install and open the app).
3. Show me the installed versions when done.

Part 2. My app
1. Ask me for my app's name (lowercase, dashes) and whether the repository should be
   private or public, explaining the difference. Create it from the template with
   `gh repo create <name> --template manoldonev/nestjs-nextjs-starter --clone`
   plus `--private` or `--public`, then work inside the new folder.
2. Run it locally: `yarn install`, `cp .env.template .env`, `yarn docker:up`,
   `yarn db:migrate`, `yarn db:seed`, `yarn dev`. Then have me open
   http://localhost:3001 (website), http://localhost:3000/api/health (API) and
   http://localhost:3000/api/docs (API docs), and confirm each one works.
3. Update the README title and first paragraph to describe my app, run `yarn format`,
   commit and push.
4. Tell me to restart Claude Code inside the app folder, accept the trust prompt and
   the offer to install the second-shift plugins, then run /second-shift:doctor. Help
   me fix anything it reports.

Part 3. Put it online
1. Read DEPLOY.md in my app's folder completely, then guide me through it step by step,
   in its order. Before step 1, tell me what I need: about 2 hours, a domain (about
   $10 a year, the only cost), and a card that Cloudflare Zero Trust asks for but does
   not charge on the free plan.
2. Give me the link for every account I need to create (Cloudflare, Render, Neon, a
   domain registrar if I have no domain) and wait while I create it.
3. For every secret, tell me exactly where it goes (which website, which page, which
   field) and let me paste it there myself.
4. Finish with DEPLOY.md's checks and explain each result in plain words. Remind me
   that the free API server sleeps after 15 idle minutes and needs about a minute to
   wake up, so I open the site a minute before a demo.

Part 4. Day to day
Explain in a few lines how I work on the app from now on: describe a change to you,
use /intake-toolkit:intake to turn an idea into a decided plan, use
/review-toolkit:review-lead before merging, and know that every push to main deploys.
```

## Start manually (developers)

You need Git, Node.js 24, Yarn 4 and Docker Desktop.

```bash
# Node 24 with fnm (reads .nvmrc): https://github.com/Schniz/fnm
fnm install && fnm use
corepack enable                  # turns on the Yarn version this repo pins

yarn install
cp .env.template .env
yarn docker:up && yarn db:migrate && yarn db:seed
yarn dev
```

Open http://localhost:3001 (web), http://localhost:3000/api/health (API), http://localhost:3000/api/docs (API docs). To put it online, follow **[DEPLOY.md](./DEPLOY.md)**.

## Work on it with Claude Code

Opening the folder in Claude Code offers to install the [second-shift](https://github.com/manoldonev/second-shift) plugins. Accept, restart Claude Code, then run `/second-shift:doctor`. If no offer appears, run `claude plugin marketplace add manoldonev/second-shift` and `claude plugin install second-shift@second-shift` once.

- **intake-toolkit**: `/intake-toolkit:intake` turns a rough idea or an issue into a clear, decided plan.
- **dev-pipeline**: builds a planned issue into a pull request and reviews it.
- **review-toolkit**: `/review-toolkit:review-lead` reviews any change before you merge it.
- **audit-toolkit**: a log of every action Claude took in a session.
- **design-toolkit**: checks screens against a design.

The plugins follow second-shift's `stable` release and update themselves in the background. To freeze a version, set `ref` in `.claude/settings.json` to a release tag. How Claude works in this repo: [CLAUDE.md](./CLAUDE.md).

## What's inside

- **NestJS 11** API: Swagger, validation, helmet, rate limiting, CORS from env, health checks, origin lock for Cloudflare
- **Next.js 16 + React 19** web app with Tailwind CSS 4 and security headers; builds for Cloudflare Workers via [vinext](https://vinext.dev/)
- **Postgres 17 + Drizzle ORM** in `packages/db`: schema, SQL migrations, seed, typed client
- **Yarn 4 workspaces**, TypeScript 5.9, ESLint 9, Prettier
- **CI**: lint, type-check, test, build, migration check, Docker build, gitleaks, CodeQL, Dependabot
- **Deploy**: Cloudflare (web and edge security), Render (API), Neon (database), GitHub Actions; only `main` deploys

```
.
├── apps/
│   ├── api/          # NestJS backend (port 3000), Dockerfile
│   └── web/          # Next.js frontend (port 3001)
├── packages/
│   └── db/           # Drizzle schema, migrations, client
├── .claude/          # Claude Code settings, rules, second-shift config
├── docs/             # Architecture, security, decisions
├── scripts/          # docker.sh, deploy-check.sh
├── render.yaml       # Render blueprint for the API
└── DEPLOY.md         # Production setup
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

- [DEPLOY.md](./DEPLOY.md): production deployment, step by step
- [CLAUDE.md](./CLAUDE.md): how Claude Code works in this repo
- [docs/architecture.md](./docs/architecture.md): architecture
- [docs/security.md](./docs/security.md): security baseline
- [docs/adr/](./docs/adr/): decisions

## License

MIT
