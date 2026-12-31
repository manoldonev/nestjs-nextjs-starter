# First setup: steps 1 to 8

Read this to put the app online for the first time, or to look up a setting that is made by hand at Neon, Render or Cloudflare. No engineering knowledge is needed. Do the steps in order. Then go on with step 9 in [website.md](website.md), step 10 in [release.md](release.md), steps 11 and 12 in [setup-finish.md](setup-finish.md) and, if you want it, step 13 in [terraform.md](terraform.md).

**After step 13, Terraform owns the settings of steps 6 to 8 that [terraform.md](terraform.md) lists.** Change them in the files, not in the dashboard.

## Words used here

- **Repository (repo):** your copy of this code on GitHub.
- **Secret:** a password-like value. It goes only into a provider's secret box, never into code or chat.
- **Variable:** a setting that is not secret, such as your domain name.
- **DNS record:** a line in your domain's address book that says where a name like `api.yourapp.com` points.
- **Proxied (orange cloud):** Cloudflare sits in the middle of that DNS record. "DNS only" (gray cloud) means it does not.
- **Origin:** the real API server on Render, behind Cloudflare.
- **Connection string:** one line that holds the database address, user and password. Treat it as a secret.

The words of Terraform: [terraform.md](terraform.md#words).

## Before you start

- A **GitHub** account with this repository in it.
- A **domain name** (for example `yourapp.com`). About $10 a year, the one thing that costs money. Cloudflare only protects a domain you control.
- A **GitHub Actions budget**, if the repository is private: [set it](../ci.md#set-a-budget) (3 minutes). When the free minutes run out, checks and deploys stop, or GitHub starts to charge your card.
- **Dependabot security updates**: [turn them on](../ci.md#turn-on-security-updates) (1 minute). The template cannot do it for you.
- **No commercial use on the free plan of Vercel.** The Hobby plan is only for personal, non-commercial projects ([terms](https://vercel.com/legal/terms), section 4, read on 2026-12-30). If you earn money with the app, plan for the Pro plan.
- A **payment card**. Cloudflare asks for one for its free Zero Trust plan and does not charge it. Render and Neon need none for their free plans.
- A **password manager** or a notes file only you can open, to keep the values you copy along the way.

## Step 1. Create the accounts (10 minutes)

1. **Cloudflare**: sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. **Render**: sign up at [render.com](https://render.com) with **Sign in with GitHub**.
3. **Neon**: sign up at [neon.com](https://neon.com) with **Sign in with GitHub**.
4. **Vercel**: sign up at [vercel.com](https://vercel.com) with **Continue with GitHub**, on the **Hobby** plan. Turn on two-factor login in your account settings.

An account you already have works too, however you log in to it.

**Success:** you can log in to all four.

**If this fails:** use the same email everywhere and check your inbox for the confirmation emails.

## Step 2. Put your domain on Cloudflare (15 minutes, then up to 24 hours of waiting)

- **To buy a new domain on Cloudflare:** in the Cloudflare dashboard open **Domain Registration** → **Register Domains**, search, pay. It is set up for you.
- **To use a domain you already own:** click **Add a domain** (or **Onboard a domain**), type it, pick the **Free** plan. Cloudflare shows two "nameservers". Log in where you bought the domain and replace its nameservers with those two.

**Success:** the domain shows **Active** in Cloudflare (you also get an email).

**If this fails:** nameserver changes can take up to 24 hours. Go on with step 3 while you wait.

## Step 3. Create the database on Neon (15 minutes)

1. In Neon, click **New Project**. Name: your app. Postgres version: **18**. Region: **AWS Europe Central 1 (Frankfurt)** (it matches the Render region in step 5).

   A new account can get a guided setup instead of this form, and that setup may pick the Postgres version for you. Choose only Postgres there (no auth, storage, functions or AI gateway), and skip the prompt for an AI agent with **I'll connect it later**. Then check the version: open **SQL Editor** and run `SHOW server_version;`. If it does not start with 18, create a new project with version 18 and delete the first one. The template is tested on 18.

2. Click **Connect**. Turn **Connection pooling off**. Copy the connection string. It starts with `postgresql://neondb_owner:`. Save it as **OWNER connection string**. This user can change the database layout, and only the deploy pipeline uses it, or you in [an urgent fix](release.md#an-urgent-fix-without-github-actions).
3. Create a second, weaker user for the running app. Open **SQL Editor**, paste this, and replace `CHOOSE_A_PASSWORD` with a long random password. Item 4 replaces it:

   ```sql
   CREATE ROLE app_user WITH LOGIN PASSWORD 'CHOOSE_A_PASSWORD'; -- temporary
   GRANT CONNECT ON DATABASE neondb TO app_user;
   GRANT USAGE ON SCHEMA public TO app_user;
   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
   GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO app_user;
   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
     GRANT USAGE ON SEQUENCES TO app_user;
   ```

   Click **Run**. Why: a user created this way is not a Neon admin, so a bug in the app cannot drop tables or create users ([Neon docs](https://neon.com/docs/manage/database-access)). The `ALTER DEFAULT PRIVILEGES` lines let it use tables that future migrations create.

   The template's app writes to the database (it creates notes), so this user may change rows. If your app only reads, give it less: in both places write `GRANT SELECT` instead of `GRANT SELECT, INSERT, UPDATE, DELETE`, and leave out the two statements about `SEQUENCES`.

4. Replace the temporary password, because the SQL Editor keeps it in its **History**. Open **Postgres database** → **Roles** → the menu of **app_user** → **Reset password** → **Reset**. Neon makes a new password and shows it. Keep it in your password manager ([Neon docs](https://neon.com/docs/manage/roles)).
5. Click **Connect** again, choose role **app_user**, turn **Connection pooling on**, copy the string. If the password shows as `****`, paste the new password in its place. Save it as **APP connection string**.

**Success:** two connection strings saved; both contain `sslmode=require`. They may end with `&channel_binding=require`, which is fine.

**If this fails:** if the SQL says the database `neondb` does not exist, use the database name shown in the **Connect** dialog instead.

## Step 4. Store the first GitHub secret (3 minutes)

In your GitHub repo: **Settings** → **Secrets and variables** → **Actions**.

On the **Secrets** tab click **New repository secret**. Name `DATABASE_URL_MIGRATIONS`, value: the OWNER connection string.

**Success:** the secret is listed (GitHub never shows the value again, which is expected).

## Step 5. Start the API on Render (15 minutes)

1. In Render, click **New** → **Blueprint**. If your repository is not in the list, connect GitHub there and give Render access to this repository only. Pick your repository. Render reads the `render.yaml` file in it and shows one service, `starter-api`, on the **Free** plan.
2. Render asks for three values:

   | Field          | Value                                                  |
   | -------------- | ------------------------------------------------------ |
   | `DATABASE_URL` | the APP connection string                              |
   | `CORS_ORIGINS` | `https://yourapp.com` (your domain, no trailing slash) |
   | `WEB_URL`      | `https://yourapp.com`                                  |

   `ORIGIN_VERIFY_SECRET` is generated for you.

3. Click **Apply** (or **Deploy Blueprint**). The first build takes 5 to 10 minutes.
4. Open the service: **Dashboard** → `starter-api`. (The Blueprint has a page of its own, without the settings below.) Copy its address at the top, like `https://starter-api-abcd.onrender.com`. Save it as **Render URL**.
5. Open **Environment**, click the eye icon next to `ORIGIN_VERIFY_SECRET`, copy the value. Save it as **Origin secret**.
6. Open **Settings** → **Deploy Hook**, copy the URL. Save it as **Deploy hook**. Treat it as a secret: anyone with it can redeploy your API.

**Success:** the service shows **Live**. Opening `Render URL/api/health/live` in a browser shows `{"status":"ok"}`. Opening `Render URL/api/health` shows `Forbidden`. That is correct: the API only talks to Cloudflare.

**If this fails:** open **Logs**. `Validation failed: …` names the setting that is missing or wrong; fix it under **Environment** and click **Manual Deploy**.

**If your plan has no Deploy Hook section:** skip item 6, set **Settings** → **Auto-Deploy** to **After CI Checks Pass**, and leave `RENDER_DEPLOY_HOOK_URL` out of step 10. Before you merge, read [Render without a deploy hook](release.md#render-without-a-deploy-hook).

## Step 6. Put the API behind Cloudflare (20 minutes)

After step 13, change the DNS record and the SSL mode in the files, not in the dashboard.

1. In Render, service **Settings** → **Custom Domains** → **Add Custom Domain**: `api.yourapp.com`.
2. In Cloudflare, open your domain → **DNS** → **Records**. Delete any `AAAA` record for `api` (Render does not support IPv6). **Add record**:

   | Type  | Name  | Target                             | Proxy status                |
   | ----- | ----- | ---------------------------------- | --------------------------- |
   | CNAME | `api` | your Render URL without `https://` | **DNS only** (gray) for now |

3. In Cloudflare, **SSL/TLS** → **Overview**: set the mode to **Full (strict)**.
4. Back in Render, wait until the custom domain shows **Verified** and the certificate shows **Issued** (5 to 30 minutes; click **Verify** if needed).
5. In Cloudflare, edit the `api` record and switch it to **Proxied** (orange). Until then Cloudflare warns that the record is not proxied; that is expected.

**Success:** `https://api.yourapp.com/api/health/live` shows `{"status":"ok"}`.

**If this fails:** Render must see the domain directly to issue its certificate, which is why the record starts gray ([Render + Cloudflare guide](https://render.com/docs/configure-cloudflare-dns)). If the browser shows error 525 or 526, wait for the certificate, or set the SSL mode to **Full** instead of Full (strict).

## Step 7. Lock the API so only Cloudflare can reach it (5 minutes)

Cloudflare will add a secret header to every request it forwards. The API refuses requests without it. After step 13, change this rule in the files, not in the dashboard.

1. In Cloudflare, open your domain → **Rules** → **Overview** → **Create rule** → **Request Header Transform Rule**.
2. Rule name: `Origin verify`.
3. **When incoming requests match**: **Custom filter expression**. Field **Hostname**, operator **equals**, value `api.yourapp.com`.
4. **Modify request header**: **Set static**. Header name `X-Origin-Verify`. Value: the Origin secret.
5. Click **Deploy**.

**Success:** `https://api.yourapp.com/api/health` now shows JSON with `"database":"up"` (it only tests the connection, so it does not wait for the migrations of step 10), while `Render URL/api/health` still shows `Forbidden`.

**If this fails:** `Forbidden` through `api.yourapp.com` means the header value does not match. Copy the Origin secret again from Render, with no spaces before or after. `"database":"down"` means the API cannot reach the database: check `DATABASE_URL` in Render against the APP connection string. Docs: [request header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/create-dashboard/).

## Step 8. Turn on Cloudflare's protection (10 minutes)

Menu names move around; search the dashboard for the bold names if you cannot find them. After step 13, change the rate limit, the custom rules and the HTTPS settings in the files, not in the dashboard.

1. **Managed WAF rules:** **Security** → **Settings**, filter **Web application exploits** (older menu: **Security** → **WAF** → **Managed rules**). Make sure **Cloudflare managed ruleset** (or **Cloudflare Free Managed Ruleset**) is on.
2. **Rate limiting:** **Security** → **Security rules** → **Create rule** → **Rate limiting rules** (older menu: **Security** → **WAF** → **Rate limiting rules**). Name `API burst`. When **URI Path** **starts with** `/api/`: the free plan does not offer the hostname here, and every address of the API starts with `/api/`. Under **When rate exceeds**: **50** requests, period **10 seconds**. Action **Block**, duration **10 seconds**. The free plan always counts per IP address, so there may be no field for it. Deploy.
3. **Bot protection:** **Security** → **Settings**, filter **Bot traffic**, leave **Bot fight mode** **off**. It challenges scripts, and the deploy check (step 12) is one: with it on, the check fails on a healthy site. It can also challenge mobile apps that call your API, and it cannot be skipped for single paths. Against crawlers see [Before you tell anyone the address](website.md#before-you-tell-anyone-the-address-20-minutes).
4. **HTTPS everywhere:** **SSL/TLS** → **Edge Certificates**: turn on **Always Use HTTPS**, set **Minimum TLS Version** to **1.2**.

**Success:** Bot fight mode is off, and each other setting shows as on/deployed. Go on with [step 9](website.md#step-9-put-the-website-on-vercel-25-minutes).
