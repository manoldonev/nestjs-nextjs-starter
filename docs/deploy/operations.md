# Day-to-day

Read this when the running app needs care: a slow first visit, a change of the database layout, a pause of the deploys, a new password or secret, or a look for changes that somebody made by hand. A red deploy and the way back: [release.md](release.md).

## The first visit after a quiet period is slow

It takes about a minute: Render's free plan sleeps after 15 idle minutes. This is expected. If your pages read from the API, [keeping its answers](website.md#optional-keep-the-answers-of-the-api) lets a page skip that wait.

## Changing the database layout

Edit `packages/db/src/schema.ts`, run `yarn db:generate`, commit the new file in `packages/db/migrations`. The next deploy applies it. The old API still runs for a moment after that, so the change must fit the old code too.

## Pausing deploys

Change the repository variable `DEPLOY_ENABLED` to any value but `true`, such as `false`, or delete it.

- A merge then changes nothing in production. The website keeps its version too, because Vercel waits for a check that does not come.
- A deploy that is already running still finishes.
- Render with **Auto-Deploy** on is not paused by this. Pause it there.

**To resume,** set it to exactly `true` and do item 3 of [step 10](release.md#step-10-first-deploy-15-minutes). It deploys the newest `main`, with every database change merged in the meantime.

## A weekly look at drift

Only if you did step 13. Give the keys to a terminal ([step 13, item 6](terraform.md#step-13-optional-keep-the-settings-in-files-1-to-2-hours), and item 2 of [the settings of Vercel](terraform.md#the-settings-of-vercel)). Run `terraform plan` in `infra/cloudflare` and in `infra/vercel`. It says "No changes", or it shows what someone changed in the dashboard.

## Changing the password of `app_user`

1. Neon → **Roles** → the menu of **app_user** → **Reset password**. Never do it in the SQL Editor, because its **History** keeps the text.
2. Render → **Environment** → put the new **APP connection string** into `DATABASE_URL` → save (Render redeploys).

Open connections stay, but each new one with the old password fails until Render runs with the new string.

## Rotating the Origin secret

If you did step 13, do not edit the rule in the dashboard. Follow [Rotating the Origin secret with Terraform](#rotating-the-origin-secret-with-terraform). Else:

1. Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` (at least 32 characters) → save.
2. Wait until the new deploy shows **Live**. Until then the old version of the API answers, and it expects the old value.
3. Then, at once, update the value in the Cloudflare `Origin verify` rule. Between the two the API refuses traffic.

### Rotating the Origin secret with Terraform

The value lives in three places: the Keychain, Render and Cloudflare. Change them in this order. Never edit the rule in the dashboard: the next `apply` would put the old value back.

1. Give the keys to a terminal ([step 13, item 6](terraform.md#step-13-optional-keep-the-settings-in-files-1-to-2-hours)), with an edit token ([how to make one](terraform.md#changing-a-setting-later)) in place of the read-only one. `terraform plan` must say "No changes".
2. Store the new value (at least 32 characters) in the Keychain. `-U` replaces the old one:

   ```bash
   security add-generic-password -a "$USER" -s yourapp-origin-verify -U -w
   ```

3. Read it into the terminal again: run the `export TF_VAR_origin_verify_secret=…` line of step 13, item 6, once more.
4. Prepare the change in Cloudflare: run `terraform apply`. The plan shows one change, the header rule. Do not answer its question yet.
5. Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` → paste the same value → save. Wait until the new deploy shows **Live**. Until then the old version of the API answers, and it expects the old value.
6. At once, answer `yes` in the terminal.

Between items 5 and 6 the API refuses traffic. **Success:** `https://api.yourapp.com/api/health` shows `"database":"up"` again.

## Where secrets live

Secrets live **only** in these places. Never paste them into code, issues or chat.

- Render's Environment page, GitHub's Actions secrets, Neon and Vercel's environment variables.
- With step 13 also in your password manager, the Keychain (the Origin secret, and the web secret if you made one) and the Terraform state in the bucket of the second account.
