# CI and what it costs

Read this before you add or change a workflow, and when you set up a new repository.

GitHub Actions is free for a public repository. In a **private** one the free amount is limited, and a busy week can use it up. Then checks and deploys stop, or GitHub charges your card. So the workflows here spend little by default, and you set a budget once.

| To do or to know                                                      | Read                                                                    |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Add, change or rename a workflow or a job                             | [Rules for a new workflow](#rules-for-a-new-workflow)                   |
| Stop GitHub from charging more than you want                          | [Set a budget](#set-a-budget)                                           |
| Dependabot alerts and security updates                                | [Turn on security updates](#turn-on-security-updates)                   |
| Price of a minute, free minutes                                       | [Prices](#prices-checked-2026-12-22)                                    |
| Cost of a push, a merge or a deploy                                   | [What a run of this template costs](#what-a-run-of-this-template-costs) |
| Why a run was skipped, why `main` repeats or skips the checks, drafts | [How the workflows save](#how-the-workflows-save)                       |
| What a green check does not prove                                     | [What CI does not catch](#what-ci-does-not-catch)                       |
| Red deploy, the jobs of a deploy                                      | [release.md](deploy/release.md#step-10-first-deploy-15-minutes)         |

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

## Turn on security updates

For every repository, private or public. It takes 1 minute. The template asks Dependabot for normal updates once a month. A fix for a vulnerable **npm** package comes at once only when these settings are on:

1. In your repository on GitHub, open **Settings** → **Advanced Security**.
2. Next to **Dependabot alerts**, click **Enable**.
3. Next to **Dependabot security updates**, click **Enable**.

**Success:** both show **Disable** instead of **Enable**.

The fixes come together in one pull request, because `.github/dependabot.yml` groups them.

This does not cover the GitHub Actions, which are pinned by commit SHA, or the Docker base image. GitHub sends no security updates for them, so they move only with the monthly update. If you hear of a problem in one of them, update it yourself.

Sources: [Configuring Dependabot security updates](https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/configuring-dependabot-security-updates), [Dependabot alerts](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependabot-alerts), [supported ecosystems](https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories).

## Prices (checked 2026-12-22)

| What                                   | Private repository                                               |
| -------------------------------------- | ---------------------------------------------------------------- |
| Free each month, GitHub Free           | $12 of usage, which is 2,000 minutes of `ubuntu-latest`          |
| `ubuntu-latest` (2 cores)              | $0.006 a minute                                                  |
| `ubuntu-slim` (1 core, 15 minutes max) | $0.002 a minute                                                  |
| Rounding                               | **Each job** rounds up to a whole minute; a failed job costs too |

Sources: [runner prices](https://docs.github.com/en/billing/reference/actions-runner-pricing), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions). If a number here disagrees with GitHub's page, GitHub is right.

### What a run of this template costs

| Run                                  | Cost                                  |
| ------------------------------------ | ------------------------------------- |
| Push to a draft                      | nothing                               |
| Push to a ready pull request         | 2 to 3 min, $0.012 to $0.018          |
| Merge, the same files passed already | 2 min slim, $0.004                    |
| Merge, everything runs again         | 2 to 3 min + 2 min slim, up to $0.022 |

These are estimates: the job times of real runs in the public template, rounded up and multiplied by the private price. Public runners have 4 cores and private ones 2, so expect more minutes, and more again as your app grows. The jobs that deploy come on top, while deployments are on: about 7 minutes for a merge that changes the API, and about 2 minutes plus 2 small jobs for another. Vercel builds the website on its own machines and costs no Actions minutes.

## How the workflows save

- **A draft pull request runs no CI.** Mark it ready when it is done. Each later push runs everything again.
- **One job, not four.** Checkout, setup and install run once, and only one job rounds up.
- **`main` does not repeat a run.** When a pull request passes, its run leaves an artifact named after the git tree. A push to `main` with the same tree skips the checks, and its run still counts as green for Deploy. In any doubt (another change was merged after the run, the pull request came from a fork, the artifact is older than 3 days, the lookup fails) everything runs.
- **A pull request is tested on the `main` of now.** GitHub can keep an old merge commit when `main` moves on. The run merges the branch into the current `main` itself, so `main` has nothing to repeat after the merge. A new conflict fails in the first minute. When GitHub sees the conflict itself, it starts no run. If `ci.yml` changed on `main` after the run was made, `main` runs everything again, because the old run did not have the new checks.
- **Types are checked once.** `yarn type-check` checks the specs too, so jest compiles them without a second check (`tsconfig.spec.json`). `yarn test` alone does not find type errors.
- **Every run of the checks builds the API image**, because a skipped run on `main` relies on it. The layers are cached between pushes to the same pull request.
- **The Terraform check runs only when `infra/` or `ci.yml` changes.** It downloads about 200 MB. A push to `main` that runs the checks always includes it.
- **`ubuntu-slim`** for small jobs, a time limit on every job, and Dependabot once a month. Security updates for npm packages come at once if you [turned them on](#turn-on-security-updates).

Public and private repositories run the same CI. A switch would need setup, and the private path would then never be tested in the template. Only CodeQL differs, because it needs a paid add-on in a private repository: it starts in a public one and turns itself on if you publish yours. Until then only its weekly schedule starts one small job, about $0.002.

## What CI does not catch

- **Anything in a draft.** Run `yarn format:check`, `yarn lint`, `yarn type-check`, `yarn test` and `yarn build` yourself. The secret scan does not run either: a secret that was pushed, even to a draft, is exposed, so replace it.
- **A secret that is in the history but no longer in the files.** The skip on `main` compares files, and the secret scan reads commits: a secret pushed straight to `main` in one commit and removed in the next is not scanned if the final files passed before. The next full run finds it.
- **A new outside problem on `main`** (a package or base image that changed after the pull request passed), when the run is not repeated.

## Rules for a new workflow

1. Add a step to the `checks` job before you add a job, and a job before you add a workflow. Put the step above "Note which files passed", which stays last.
2. Use `ubuntu-slim` when the job needs no Docker and little work.
3. Set `timeout-minutes` on every job. The default is 6 hours.
4. Skip drafts, and set `concurrency` with `cancel-in-progress` for pull requests. Never cancel a deploy.
5. Avoid schedules. If you need one, make it weekly or slower.
6. Keep the safe default: when a rule cannot tell what changed, everything runs.
7. Renaming `ci.yml` breaks the check for a repeated run. Renaming its job `deploy`, or the last job of `deploy.yml`, breaks the check that Vercel waits for: change the setting in Vercel, or `infra/vercel/checks.tf`, with it.
