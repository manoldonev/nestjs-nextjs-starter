# Finish the setup: steps 11 and 12

Read this after the first deploy ([step 10](release.md#step-10-first-deploy-15-minutes)), to turn on the API docs (Swagger) or an admin page behind a login, or to check that the live site is deployed and locked down.

## Step 11. Protect the API docs and admin pages with Cloudflare Access (15 minutes)

The API docs (Swagger) are off in production. If you want them on, put a login in front of them first.

1. Cloudflare home → **Zero Trust**. Pick a team name (anything, such as your app name), choose the **Free** plan, enter payment details (not charged).
2. **Zero Trust** → **Settings** → **Authentication** → **Login methods**: make sure **One-time PIN** is listed (it emails a code; no extra accounts needed).
3. **Access controls** → **Applications** → **Create new application** → **Self-hosted and private** → **Add public hostname**. Domain: `api.yourapp.com`, path: `api/docs`.
4. **Create a new policy**: name `Team`, action **Allow**, include **Emails** and list the people allowed in. Save, then **Create**.
5. Only now, if you want the docs: Render → **Environment** → add `ENABLE_SWAGGER` = `true` → save (Render redeploys).

Use the same recipe for any admin page you add later. Docs: [self-hosted Access apps](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/).

**Success:** `https://api.yourapp.com/api/docs` asks for your email and a code before showing the docs.

## Step 12. Check everything (5 minutes)

GitHub → **Actions** → **Deploy check** → **Run workflow**. Open the run and read the lines:

```
  PASS  Website serves commit 0123456789abcdef0123456789abcdef01234567
  PASS  https://api.yourapp.com/api/health answers and the database is up
  PASS  Website and API belong together (the API runs commit 0123456789abcdef0123456789abcdef01234567)
  PASS  Direct request to the Render URL is refused (HTTP 403)
RESULT: PASS. Everything is deployed and locked down.
```

A commit is one version of the code. Every `FAIL` line says what to fix. Do not run the check while a deploy runs. The check opens no page, so look at `https://yourapp.com` yourself. How it compares the commits, and how to run it locally: [The deploy check](release.md#the-deploy-check).

Your app is complete now. Before you give the address to anybody, do [Before you tell anyone the address](website.md#before-you-tell-anyone-the-address-20-minutes). [Step 13](terraform.md) is optional.
