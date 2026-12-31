# Deploy your app

One recommended path, on free plans, that you can follow without being an engineer. This file leads to its steps. Plan for about **2 hours** the first time, plus up to a day of waiting if you move an existing domain.

## What you end up with

![The browser gets the page from the website on Vercel, and calls the API on Render through Cloudflare. The API reads the database on Neon. A call that goes past Cloudflare is refused.](docs/running-system.svg)

- **Website** runs on Vercel. Its firewall challenges bots and limits how fast one visitor can call you.
- **Cloudflare** holds your domain and sits in front of the API. It blocks known attacks, limits how fast one visitor can call you, and hides the API server's real address.
- **API** (the backend) runs as a Docker container on Render.
- **Database** is Postgres on Neon.
- **GitHub Actions** deploys each merge to `main` whose checks are green, while deployments are on (step 10).

The page of the template calls the API from the browser. The dotted line is for pages that you add later.

## Rules for every task

- Secrets live only [in these places](docs/deploy/operations.md#where-secrets-live). Never paste one into code, an issue or a chat.
- After step 13, change a setting that Terraform owns in `infra/`, not in a dashboard. Only the operator runs Terraform.
- `yourapp.com` stands for your domain, `starter-api` for the service at Render.

## Where to read

| To do or to know                                                  | Read                                           |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| First setup: accounts, domain, Neon, Render, Cloudflare           | [setup.md](docs/deploy/setup.md)               |
| Origin lock, WAF, rate limit, Bot Fight Mode                      | [setup.md](docs/deploy/setup.md)               |
| Vercel: project, variables, firewall, domain, `/version.txt`      | [website.md](docs/deploy/website.md)           |
| Crawlers, `robots.txt`, `WEB_VERIFY_SECRET`, keep answers (cache) | [website.md](docs/deploy/website.md)           |
| Move a copy away from Cloudflare Workers                          | [website.md](docs/deploy/website.md)           |
| What a merge ships, `DEPLOY_ENABLED`, a red deploy, an old run    | [release.md](docs/deploy/release.md)           |
| Roll back, or deploy while GitHub Actions stands still            | [release.md](docs/deploy/release.md)           |
| Swagger or an admin page behind a login; the deploy check         | [setup-finish.md](docs/deploy/setup-finish.md) |
| Terraform: import, plan, apply, drift, a DNS record               | [terraform.md](docs/deploy/terraform.md)       |
| Free plan limits, usage emails, a suspended service               | [limits.md](docs/deploy/limits.md)             |
| Rotate a secret or password, pause deploys, migration, slow visit | [operations.md](docs/deploy/operations.md)     |

## The steps

"DEPLOY.md step 10" in code or a document means the step in this table.

| Step | What                                         | File            |
| ---- | -------------------------------------------- | --------------- |
| 1    | Create the accounts                          | setup.md        |
| 2    | Put your domain on Cloudflare                | setup.md        |
| 3    | Create the database on Neon                  | setup.md        |
| 4    | Store the first GitHub secret                | setup.md        |
| 5    | Start the API on Render                      | setup.md        |
| 6    | Put the API behind Cloudflare                | setup.md        |
| 7    | Lock the API so only Cloudflare can reach it | setup.md        |
| 8    | Turn on Cloudflare's protection              | setup.md        |
| 9    | Put the website on Vercel                    | website.md      |
| 10   | First deploy                                 | release.md      |
| 11   | Protect the API docs with Cloudflare Access  | setup-finish.md |
| 12   | Check everything                             | setup-finish.md |
| 13   | Optional: keep the settings in files         | terraform.md    |

## Before you tell anyone the address

Part of the deploy, not later: crawlers can find a new site within hours. In this order:

1. [Know the limits that can take the site down](docs/deploy/limits.md#1-know-the-limits-that-can-take-the-site-down)
2. [Turn on the usage emails](docs/deploy/limits.md#2-turn-on-the-usage-emails)
3. [Decide about crawlers](docs/deploy/website.md#3-decide-about-crawlers)
4. [If the API still gets too many calls: only your website may call it](docs/deploy/website.md#4-if-the-api-still-gets-too-many-calls-only-your-website-may-call-it)
