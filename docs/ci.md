# CI and what it costs

GitHub Actions is free for a public repository. In a **private** one the free amount is limited, and a busy week can use it up. Then checks and deploys stop, or GitHub charges your card. So the workflows here spend little by default, and you set a budget once.

---

## Set a budget

For a private repository, before the first pull request. It takes 3 minutes.

1. Open [github.com/settings/billing](https://github.com/settings/billing) → **Budgets and alerts**. If an organization owns the repository, use the organization's billing settings.
2. Under **Included usage alerts**, select **Receive alerts when my included usage reaches 90% and 100%**. This one warns you about the free amount.
3. **New budget** → **Product-level budget** → **Actions**. Scope: your whole account, because all private repositories share the free amount.
4. Enter the most you agree to pay in a month on top of the free amount, for example $5.
5. Select **Stop usage when budget limit is reached**. Without it GitHub only sends an email and keeps charging.
6. Select **Receive budget threshold alerts** (75%, 90% and 100% of the budget) → **Create budget**.

**Success:** the budget is in the list, and it says that usage stops at the limit.

Without a payment method GitHub charges nothing: Actions stop when the free amount is used up. The first warning comes only at 90%, so look at the usage on the same billing page after the first busy week.

Source: [Setting up budgets](https://docs.github.com/en/billing/how-tos/set-up-budgets).

---

## Prices (checked 2026-12-22)

| What                                   | Private repository                                               |
| -------------------------------------- | ---------------------------------------------------------------- |
| Free each month, GitHub Free           | $12 of usage, which is 2,000 minutes of `ubuntu-latest`          |
| `ubuntu-latest` (2 cores)              | $0.006 a minute                                                  |
| `ubuntu-slim` (1 core, 15 minutes max) | $0.002 a minute                                                  |
| Rounding                               | **Each job** rounds up to a whole minute; a failed job costs too |

Sources: [runner prices](https://docs.github.com/en/billing/reference/actions-runner-pricing), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions). If a number here disagrees with GitHub's page, GitHub is right.

### What a run of this template costs

| Run                                        | Before: four jobs | Now                        |
| ------------------------------------------ | ----------------- | -------------------------- |
| Push to a draft                            | 8 min, $0.048     | nothing                    |
| Push to a ready pull request, sources only | 8 min, $0.048     | 2 min, $0.012              |
| The same, and the API image is built       | 8 min, $0.048     | 3 min, $0.018              |
| Markdown only                              | 8 min, $0.048     | 1 min, $0.006              |
| Merge, same files passed already           | 7 min, $0.042     | 2 min slim, $0.004         |
| Merge, everything runs again               | 7 min, $0.042     | 3 min + 2 min slim, $0.022 |

These are estimates: the job times of real runs in the public template, rounded up and multiplied by the private price. Public runners have 4 cores and private ones 2, so expect more minutes, and more again as your app grows. The jobs that deploy come on top.

---

## How the workflows save

- **A draft pull request runs no CI.** Mark it ready when it is done. Each later push runs everything again.
- **One job, not four.** Checkout, setup and install run once, and only one job rounds up.
- **Markdown only:** the secret scan runs alone.
- **`main` does not repeat a run.** When a pull request passes, its run leaves an artifact named after the git tree. A push to `main` with the same tree skips the checks, and Deploy starts as usual. In any doubt (another change was merged in between, the artifact is older than 3 days, the lookup fails) everything runs.
- **The API image is built only when a file changes that can break it alone**: the Dockerfile, a `package.json`, the lockfile, a build config. Every full run on `main` builds it too.
- **`ubuntu-slim`** for small jobs, a time limit on every job, Dependabot once a month (security updates still come at once), and Jest on all cores.

Public and private repositories run the same CI. A switch would need setup, and the private path would then never be tested in the template. Only CodeQL differs, because it needs a paid add-on in a private repository: it starts in a public one and turns itself on if you publish yours.

---

## What CI does not catch

- **A broken image from a source file.** If a pull request changes only sources and the image breaks (for example an import of a package that `apps/api/package.json` does not list), CI passes and Render's build fails. Render keeps the old version online. To check: `docker build -f apps/api/Dockerfile .`
- **A badly formatted Markdown file** in a Markdown-only pull request. The run on `main` then fails and Deploy waits. Run `yarn format` before you commit.
- **Anything in a draft.** Run `yarn lint`, `yarn type-check`, `yarn test` and `yarn build` yourself.
- **A new outside problem on `main`** (a package or base image that changed after the pull request passed), when the run is not repeated.

---

## Rules for a new workflow

1. Add a step to the `checks` job before you add a job, and a job before you add a workflow.
2. Use `ubuntu-slim` when the job needs no Docker and little work.
3. Set `timeout-minutes` on every job. The default is 6 hours.
4. Skip drafts, and set `concurrency` with `cancel-in-progress` for pull requests. Never cancel a deploy.
5. Avoid schedules. If you need one, make it weekly or slower.
6. Keep the safe default: when a rule cannot tell what changed, everything runs.
7. Renaming `CI` or `ci.yml` breaks Deploy and the check for a repeated run. Change them together.

---

**Last Updated:** 2026-12-22
