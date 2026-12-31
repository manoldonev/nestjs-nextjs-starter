# ADR-003: Deploys at Set Times

**Status:** Replaced by [ADR-004](./0004-website-on-vercel.md)
**Date:** 2026-12-29
**Supersedes:** the "after CI" start of a deploy in [ADR-002](./0002-postgres-and-deployment.md)

---

## Decision

The Deploy workflow starts by the clock, or by hand from the Actions tab. It no longer starts after each merge.

- **By the clock** it deploys only when CI passed for a push of the newest commit of `main`, and only when a file that production uses changed since the last deploy. Documents, tests, `scripts/`, `infra/` and the other workflows deploy nothing. `scripts/should-deploy.mjs` decides this.
- **By hand** it always deploys, and does not ask for CI.

The times in `.github/workflows/deploy.yml` (06:23 and 18:23 UTC) are an example. Each project sets its own `cron` and `timezone`.

## Why

- Each deploy of the website empties its stored pages, and each deploy restarts the API. With fewer deploys, stored pages and answers live longer.
- The free allowances last longer: fewer builds, fewer Actions minutes in a private repository, and fewer reads of the database to build the pages again.
- Merges stay free: several of them ship together.

## Other options

- **A deploy after each merge.** A merge is live within minutes, but a busy day empties the store many times.
- **A start by hand only.** A forgotten start leaves production old, also after a security fix.

## Price

- **A merge is not live at once.** With the example times it waits up to 12 hours, and one more slot when its CI is still running or red at that time. An urgent fix needs a start by hand.
- **The clock is not exact.** GitHub [can start a scheduled run late, or drop it](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) when it is busy. In a public repository it turns the schedule off after 60 days without activity.
- Several migrations can run together, at a time when nobody watches. The old API still runs right after them, so each migration must fit the old code.
- A fault is harder to trace to one merge.
- Running an old deploy again to go back does not last: the next start by the clock deploys `main` again. Revert the change on `main`, or pause deploys.
- A deploy still ships everything: the migration job also runs without a new migration, and then changes nothing.
- Render with its own auto-deploy, and Vercel, do not follow the clock. They deploy on their own.

---

**Last Updated:** 2026-12-29
