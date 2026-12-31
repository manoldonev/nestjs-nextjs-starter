# ADR-004: The Website on Vercel, and Each Green Merge Goes Live

**Status:** Accepted
**Date:** 2026-12-31
**Supersedes:** [ADR-003](./0003-deploys-at-set-times.md), and the host of the website in [ADR-002](./0002-postgres-and-deployment.md)

---

## Decision

- **The website runs on Vercel,** with the plain build of Next.js. There is no second build and no second host that stands by. The API stays on Render behind Cloudflare, and the database on Neon.
- **Each green merge goes live.** After a green CI run on `main` the same run deploys: the database migration, the API, and a last job. Vercel builds the website at once, but gives the new version the domain only when that last job is green.
- **The API ships only when it changed.** The live API says which commit it runs. A run for an older commit ships nothing. The migration runs each time.
- **One switch.** All of this happens only while the repository variable `DEPLOY_ENABLED` is `true`.

## Why

- **The free plan of Cloudflare Workers gives a request 10 ms of computing time.** A page with a lot of data needs more. An app built from this template had to store finished pages to stay below that, and then needed rules, purges and a token to keep the store right.
- **vinext, the way to run Next.js on Workers, is in beta.** Each new feature of Next.js had to be checked against it, and each change had to work on two builds.
- **The reason for deploys at set times is gone.** They kept stored pages alive longer. Vercel also builds each merge by itself and knows no clock.

## Other options

- **Stay on Workers with stored pages.** It works, with the machinery above.
- **Workers with the paid plan.** It removes the limit, for $5 a month. The template's path is free.
- **GitHub publishes the website with Vercel's command.** The same order, with one more secret and more Actions minutes.

## Price

- **Vercel's Hobby plan is only for personal, non-commercial use.** An app that earns money needs the Pro plan.
- The website is no longer behind Cloudflare. Its protection is Vercel's firewall, a second set of rules to know.
- When Vercel is down, or pauses the account, the website is down.
- A merge changes production without another question. Several merges close together wait for each other.
- When GitHub Actions stands still, nothing goes live by itself. [DEPLOY.md](../deploy/release.md#an-urgent-fix-without-github-actions) has the way by hand.
- Vercel lets a version go live after a skipped check. So the last job always runs, and a test holds this.
- The old API runs after the migration until the new one is up. So each migration must fit the old code. The API deploys before the website, so a change of an answer only adds fields.

---

**Last Updated:** 2026-12-31
