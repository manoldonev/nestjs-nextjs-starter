# Deploy your app

One recommended path, written so you can follow it without being an engineer. Plan for about **2 hours** the first time, plus up to a day of waiting if you move an existing domain.

## What you end up with

```
visitor ──► Cloudflare ──► yourapp.com        website (Cloudflare Workers)
                     └──► api.yourapp.com     API (Render) ──► database (Neon)
```

- **Cloudflare** sits in front of everything. It blocks known attacks, limits how fast one visitor can call you, and hides the API server's real address.
- **Website** runs on Cloudflare Workers (Cloudflare's servers all over the world).
- **API** (the backend) runs as a Docker container on Render.
- **Database** is Postgres on Neon.
- **GitHub Actions** deploys what landed on `main` and passed the checks, at set times or when you start it by hand, while deployments are on (step 10).

## Words used here

| Word                   | Meaning                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Repository (repo)      | Your copy of this code on GitHub.                                                            |
| Secret                 | A password-like value. It goes only into a provider's secret box, never into code or chat.   |
| Variable               | A setting that is not secret, such as your domain name.                                      |
| DNS record             | A line in your domain's address book that says where a name like `api.yourapp.com` points.   |
| Proxied (orange cloud) | Cloudflare sits in the middle of that DNS record. "DNS only" (gray cloud) means it does not. |
| Origin                 | The real API server on Render, behind Cloudflare.                                            |
| Connection string      | One line that holds the database address, user and password. Treat it as a secret.           |
| Terraform              | A tool that keeps the settings of a provider in files (step 13, optional).                   |
| State                  | Terraform's own list of what it manages, with all values, also the secret ones.              |
| Import                 | Write an existing setting into the state. It changes nothing at the provider.                |
| Plan                   | Show what Terraform would change.                                                            |
| Apply                  | Do what the plan shows.                                                                      |
| Drift                  | A difference between the files and the provider, such as a change made in the dashboard.     |

## Before you start

- A **GitHub** account with this repository in it.
- A **domain name** (for example `yourapp.com`). This is the one thing that costs money, about $10 a year. Cloudflare's protection only works on a domain you control.
- A **GitHub Actions budget**, if the repository is private: [set it](./docs/ci.md#set-a-budget) (3 minutes). When the free minutes run out, checks and deploys stop, or GitHub starts to charge your card.
- **Dependabot security updates**: [turn them on](./docs/ci.md#turn-on-security-updates) (1 minute). They are a setting of your repository, so the template cannot do it for you.
- A **payment card**. Cloudflare asks for one to turn on its free Zero Trust plan and does not charge it. Render and Neon do not need one for their free plans.
- A **password manager** or a notes file only you can open, to keep the values you copy along the way.

## Free plan limits (checked 2026-12-20, GitHub Actions 2026-12-22, Cloudflare Workers 2026-12-26)

| Service                        | What the free plan gives you                                                                                                                  | Source                                                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Render web service             | 512 MB RAM, 0.1 CPU, 750 hours a month. **Sleeps after 15 minutes with no visits; the next visit waits about 1 minute.** No shell access.     | [render.com/docs/free](https://render.com/docs/free)                                                                                        |
| Neon Postgres                  | **1 GB storage per project**, 100 compute-hours a month per project, sleeps after 5 idle minutes, 5 GB data transfer a month. No card needed. | [neon.com/pricing](https://neon.com/pricing)                                                                                                |
| Cloudflare Workers             | 100,000 requests a day, 10 ms CPU per request, static files free and unlimited ([not with stored pages](#optional-stored-pages)).             | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)                                                              |
| Cloudflare Zero Trust (Access) | $0, up to 50 users. Needs payment details, not charged.                                                                                       | [Zero Trust plans](https://www.cloudflare.com/plans/zero-trust-services/), [setup](https://developers.cloudflare.com/cloudflare-one/setup/) |
| Cloudflare WAF                 | The "Cloudflare Free Managed Ruleset".                                                                                                        | [Managed rules](https://developers.cloudflare.com/waf/managed-rules/)                                                                       |
| Cloudflare rate limiting       | 1 rule, counted per IP address over 10 seconds.                                                                                               | [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)                                                           |
| Cloudflare Bot Fight Mode      | Free, whole-domain, no exceptions for single paths. **Leave it off** (step 8).                                                                | [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/)                                                        |
| Cloudflare Transform Rules     | Available on all plans. The number of rules on Free (10) is **unverified**.                                                                   | [Transform Rules](https://developers.cloudflare.com/rules/transform/)                                                                       |
| Render deploy hooks            | A secret URL that starts a deploy. Whether the free plan includes them is **unverified**.                                                     | [Deploy hooks](https://render.com/docs/deploy-hooks)                                                                                        |
| GitHub Actions                 | Free for public repositories. Private: $12 of usage a month, which is 2,000 minutes of the standard Linux runner.                             | [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)                                               |

Free plans change often. If a number here disagrees with the provider's page, the provider is right.

---

## Step 1. Create the accounts (10 minutes)

1. **Cloudflare**: sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. **Render**: sign up at [render.com](https://render.com) with **Sign in with GitHub**.
3. **Neon**: sign up at [neon.com](https://neon.com) with **Sign in with GitHub**.

An account you already have works too, however you log in to it.

**Success:** you can log in to all three.

**If this fails:** use the same email everywhere and check your inbox for the confirmation emails.

## Step 2. Put your domain on Cloudflare (15 minutes, then up to 24 hours of waiting)

Pick one:

- **Buy a new domain on Cloudflare:** in the Cloudflare dashboard open **Domain Registration** → **Register Domains**, search, pay. It is set up for you.
- **Use a domain you already own:** click **Add a domain** (or **Onboard a domain**), type it, pick the **Free** plan. Cloudflare shows two "nameservers". Log in where you bought the domain and replace its nameservers with those two.

**Success:** the domain shows **Active** in Cloudflare (you also get an email).

**If this fails:** nameserver changes can take up to 24 hours. You can keep going with step 3 while you wait.

## Step 3. Create the database on Neon (15 minutes)

1. In Neon, click **New Project**. Name: your app. Postgres version: **18**. Region: **AWS Europe Central 1 (Frankfurt)** (it matches the Render region in step 5).

   A new account can get a guided setup instead of this form, and that setup may pick the Postgres version for you. Choose only Postgres there (no auth, storage, functions or AI gateway), and skip the prompt for an AI agent with **I'll connect it later**. Then check the version: open **SQL Editor** and run `SHOW server_version;`. If it does not start with 18, create a new project with version 18 and delete the first one. The template is tested on 18.

2. Click **Connect**. Turn **Connection pooling off**. Copy the connection string. It starts with `postgresql://neondb_owner:`. Save it as **OWNER connection string**. This user can change the database layout, and only the deploy pipeline uses it.
3. Create a second, weaker user for the running app. Open **SQL Editor**, paste this, and replace `CHOOSE_A_PASSWORD` with a long random password. It is only temporary, and point 4 replaces it:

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

4. Replace the temporary password. The SQL Editor keeps the text of each query in its **History**, also the password in it, so that one must not stay in use. Open **Postgres database** → **Roles** → the menu of **app_user** → **Reset password** → **Reset**. Neon makes a new password and shows it. Keep it in your password manager ([Neon docs](https://neon.com/docs/manage/roles)).
5. Click **Connect** again, choose role **app_user**, turn **Connection pooling on**, copy the string. If the password shows as `****`, paste the new password in its place. Save it as **APP connection string**.

**Success:** two connection strings saved; both contain `sslmode=require`. They may end with `&channel_binding=require`, which is fine.

**If this fails:** if the SQL says the database `neondb` does not exist, use the database name shown in the **Connect** dialog instead.

## Step 4. Store the first GitHub secret (3 minutes)

In your GitHub repo: **Settings** → **Secrets and variables** → **Actions**.

On the **Secrets** tab click **New repository secret**:

| Name                      | Value                       |
| ------------------------- | --------------------------- |
| `DATABASE_URL_MIGRATIONS` | the OWNER connection string |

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

If there is no **Deploy Hook** section on your plan, skip item 6 and instead set **Settings** → **Auto-Deploy** to **After CI Checks Pass**. Leave `RENDER_DEPLOY_HOOK_URL` out of step 9. Render then deploys on its own, after each merge. The migrations run only when the Deploy workflow runs (step 10), so an API that needs a new migration would be live before its database is ready. For a merge with a new migration, therefore: set **Auto-Deploy** to **Off**, merge, wait until CI is green on `main`, and start a deploy by hand (step 10). When **Apply database migrations** is green, open the service in Render and press **Manual Deploy** → **Deploy latest commit**. Then set **Auto-Deploy** back. This way also does not obey the deployment switch of step 10: Render deploys while deployments are off.

## Step 6. Put the API behind Cloudflare (20 minutes)

If you did step 13, Terraform owns the DNS record and the SSL mode: change them in the files, not in the dashboard. The same holds for steps 7 and 8.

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
3. **Bot protection:** **Security** → **Settings**, filter **Bot traffic**, leave **Bot fight mode** **off**. It challenges scripts, and the deploy check (step 12) is one: with it on, the check fails on a healthy site. It can also challenge mobile apps that call your API, and it cannot be skipped for single paths. Against crawlers use the rules of [Before you tell anyone the address](#before-you-tell-anyone-the-address-20-minutes).
4. **HTTPS everywhere:** **SSL/TLS** → **Edge Certificates**: turn on **Always Use HTTPS**, set **Minimum TLS Version** to **1.2**.

**Success:** Bot fight mode is off, and each other setting shows as on/deployed.

## Step 9. Connect GitHub to Cloudflare (10 minutes)

1. Cloudflare → your profile icon → **My Profile** → **API Tokens** → **Create Token** → template **Edit Cloudflare Workers** → **Use template**. Name it, for example `yourapp-deploy`. The form lists policies: click the pencil next to **Zone policy** and include only your domain, then the pencil next to **Account policy** and include only your account. Delete the permission **Workers R2 Storage** from the Account policy; type `R2` into its search box to find it. The deploy does not use R2, Cloudflare's file storage. Leave the rest. (An older form calls these **Zone Resources** and **Account Resources**.) **Continue to summary** → **Create Token**. Copy it (shown once). After step 13, change this token in the files, not in the dashboard.
2. Copy your **Account ID**: Cloudflare home → **Workers & Pages**; it is in the right-hand column (or in the browser address bar after `dash.cloudflare.com/`).
3. In GitHub (**Settings** → **Secrets and variables** → **Actions**), add:

   **Secrets** tab:

   | Name                     | Value           |
   | ------------------------ | --------------- |
   | `CLOUDFLARE_API_TOKEN`   | the token       |
   | `CLOUDFLARE_ACCOUNT_ID`  | the account ID  |
   | `RENDER_DEPLOY_HOOK_URL` | the Deploy hook |

   **Variables** tab:

   | Name                  | Value                         |
   | --------------------- | ----------------------------- |
   | `WEB_DOMAIN`          | `yourapp.com`                 |
   | `NEXT_PUBLIC_API_URL` | `https://api.yourapp.com/api` |
   | `RENDER_ORIGIN_URL`   | the Render URL                |

**Success:** 4 secrets and 3 variables listed.

Nothing is deployed yet: deployments stay off until you switch them on in step 10.

**If this fails:** if a later deploy says the token lacks permission to add the domain, edit the token and add **Zone** → **DNS** → **Edit** for your domain (whether the template already covers it is **unverified**).

## Step 10. First deploy (10 minutes)

1. Switch deployments on: GitHub → **Settings** → **Secrets and variables** → **Actions** → **Variables** tab → **New repository variable**. Name `DEPLOY_ENABLED`, value `true`.
2. GitHub → **Actions** → **Deploy** → **Run workflow** → **Run workflow**.
3. Watch the jobs: **Build the API image**, then **Apply database migrations**, then **Deploy API to Render** and **Deploy web to Cloudflare Workers**.

From now on this runs by itself at set times, while the switch is on. The template's times, 06:23 and 18:23 UTC, are only an example. **Set your own:** change `cron` and `timezone` in `.github/workflows/deploy.yml` ([how to write them](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)).

- **What a run by the clock deploys:** everything merged since the last deploy, together. It deploys nothing when CI has not passed on the newest commit of `main`, or when only documents, tests or scripts changed. The run's **Summary** page then says why.
- **Why not after each merge:** fewer deploys mean that stored pages and answers live longer, and that the free allowances last. The reasons and the price: [ADR-003](./docs/adr/0003-deploys-at-set-times.md).
- **What it costs you:** a merge is not live at once. GitHub can also start a run late, or drop it, when it is busy. In a public repository it turns the schedule off after 60 days without activity; switch it on again under **Actions** → **Deploy**.
- **To deploy now,** for example an urgent fix: wait until CI is green on `main`, then **Actions** → **Deploy** → **Run workflow**. A run by hand always deploys everything and does not check CI. Do the same after you change a secret or a variable, because the clock looks only at files.
- **After a red run by the clock:** GitHub notifies the person who last changed the `cron` line. The next run tries again.

**Nobody is asked first:** it changes the production database, then deploys the API and the website. Your review before the merge is the approval. Undoing a merge does not undo its database change. To stop deploys for a while, see [Pausing deploys](#day-to-day).

GitHub can ask a person to approve each deploy ("required reviewers"), but on the Free, Pro and Team plans only in public repositories ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)), and the template does not set it up.

**Success:** all jobs green. `https://yourapp.com` shows the welcome page, and its **Check API health** button shows `"database":"up"`.

**If this fails:** click the red job and read the last lines. If no job is red but the build, migrate and deploy jobs are gray (skipped), read the notice on the run's **Summary** page.

- `Deploy skipped. Deployments are off. …`: set `DEPLOY_ENABLED` to exactly `true`, then run the workflow again.
- `Deploy skipped. Not set yet: …` lists the secrets or variables still missing.
- A red **Build the API image**: the API image does not build. The database and the live app were not changed.
- A migrate error mentioning a password or SSL: re-copy the OWNER connection string into `DATABASE_URL_MIGRATIONS`.
- A Cloudflare authentication error: re-create the API token (step 9).
- All jobs are green, but your browser cannot find `yourapp.com`: your network may still remember that the name had no address before the deploy. Try a phone with Wi-Fi off. The old answer goes away by itself, usually within 30 minutes.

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
  PASS  https://yourapp.com/ answers
  PASS  Direct request to the Render URL is refused (HTTP 403)
RESULT: PASS. Everything is deployed and locked down.
```

Every `FAIL` line says what to fix. Engineers can run the same check locally with `yarn deploy:check` (it reads the variables through the GitHub CLI).

## Step 13. Optional: keep the Cloudflare settings in files (1 to 2 hours)

Your app is complete without this step. Steps 6 to 8 are clicks in the Cloudflare dashboard, and no file records them. Terraform takes those settings over into files in `infra/cloudflare`, so a change is reviewed like code and a change in the dashboard shows up. It imports what exists and changes nothing in Cloudflare. The only new things that stay are a second, free Cloudflare account with a storage bucket, and new keys. You run each command yourself, on your computer. Do not paste a token into a chat, an issue or a file.

After this step Terraform owns the DNS record of the API, **all** rules of the header rules, of the rate limiting rules and, if you have some, of the custom rules, the SSL/TLS mode, **Always Use HTTPS**, the minimum TLS version, and the name and the rights of the deploy token (step 9), but not its value. The website's domain stays in `apps/web/cloudflare.config.ts`. The managed WAF rules, Bot fight mode and Cloudflare Access stay clicks.

The commands are for macOS. On another system install Terraform [as HashiCorp describes](https://developer.hashicorp.com/terraform/install), and use your own password store in place of the Keychain in item 7.

1. **Install Terraform and `jq`,** a tool that reads the answers of Cloudflare.

   ```bash
   brew tap hashicorp/tap
   brew install hashicorp/tap/terraform jq
   ```

   _Check:_ this shows 1.17 or newer:

   ```bash
   terraform version
   ```

2. **Make the read-only token.** Cloudflare → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**. Name `yourapp-terraform-read`. The form lists policies, and the pencil next to one opens it. In the **Zone policy** include only your domain, and use the search box to find four permissions: `DNS`, `Zone Settings`, `Zone WAF`, `Transform Rules`. Tick only **Read** in each row. Then add one right outside the Zone policy: **User** → **API Tokens** → **Read**. `tokens.tf` describes the deploy token, and without this right every plan fails on it. For the end date take the longest preset up to one year. With **Custom**, look at the start date: it can be tomorrow, and until then each call fails with "Authentication error". Save the token in the password manager. It can only read, so a wrong step cannot change the site.
3. **Make a second account, and the bucket in it.** A bucket is a folder in R2, Cloudflare's file storage. It will hold the state, and the state holds the Origin secret. In the account of your site, each token that may edit Workers can reach each bucket: it can publish a Worker that is connected ("bound") to the bucket, and [Cloudflare asks for no right on the bucket](https://developers.cloudflare.com/workers/authorization/workers/). The deploy token in GitHub is such a token. So the bucket goes into an account that holds nothing else.

   - Look at the deploy token of step 9: **My Profile** → **API Tokens** → that token → **Edit**. Its **Account policy** must include only the account of your site, not all accounts. If the policy lists **Workers R2 Storage**, delete that permission: the deploy does not need it. Save. The value of the token stays, so GitHub needs no change.
   - [Create an additional free account](https://developers.cloudflare.com/fundamentals/account/create-account/) with the same login: **Accounts** → **Create Account**. Cloudflare allows this when your login is at least seven days old. Name it, for example, `yourapp-state`.
   - Open the new account → **R2**. Switch R2 on; it can ask for a card, and the state file is far below the free 10 GB. **Create bucket** `yourapp-tfstate`. Leave public access off.

   From now on the dashboard shows the account that you opened last. The domain, the Worker and the read-only token stay in the account of your site.

4. **Make the key of the bucket.** Still in the second account: **R2** → **Manage** next to **API Tokens** → **Create Account API token**, not a User API token. Right: **Object Read & Write**, only this bucket. Save the **Access Key ID** and the **Secret Access Key** in the password manager.
5. **Prove that the deploy token cannot reach the bucket.** Do this before the state is stored. Cloudflare does not show the real token again, so a short-lived copy of it tries to bind the bucket to a Worker.

   - Make a token as in step 9, for the account of your site and with the same permissions as the deploy token. Name `yourapp-bucket-test`. For the end date take a preset such as **7 days**.
   - Copy the id of the account **of your site**, where the Worker runs: open that account, then **Workers & Pages** → **Account ID**. The id of the second account is wrong here, and so is a zone id, which also has 32 characters.
   - Open a new terminal, only for this test. Put that account id into the first line, and the name of the bucket, exactly as the second account shows it, into the second:

   ```bash
   ACCOUNT_ID="ID_OF_THE_ACCOUNT_OF_YOUR_SITE"
   BUCKET="yourapp-tfstate"
   ```

   Run this line and paste the test token. It shows nothing while you paste:

   ```bash
   printf 'Paste the test token: '; read -rs TEST_TOKEN; echo
   ```

   Then run the test:

   ```bash
   cd "$(mktemp -d)"
   echo 'export default { fetch: () => new Response("test") };' > main.js
   WORKER="https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/scripts/yourapp-bucket-test"
   publish() { curl -s -X PUT "$WORKER" -H "Authorization: Bearer $TEST_TOKEN" -F "metadata={\"main_module\":\"main.js\",\"compatibility_date\":\"2026-12-20\",\"bindings\":[$1]};type=application/json" -F "main.js=@main.js;type=application/javascript+module" | jq '{success, errors}'; }
   publish ''
   publish "{\"type\":\"r2_bucket\",\"name\":\"BUCKET\",\"bucket_name\":\"$BUCKET\"}"
   ```

   The first `publish` has no bucket and must say `"success": true`. If it does not, the test proves nothing. "Authentication error" means a wrong account id, or a token that is not valid yet: look at its start date.

   The second one tries to bind the bucket:

   - **Good:** `"success": false` with the error 10085, "R2 bucket … not found". The token cannot see the bucket. A wrong name gives the same error, so compare the name once more.
   - **Stop:** `"success": true`. The bucket is in the account of your site. Do not store the state in it. Delete it and its key, make both in the second account (items 3 and 4), and run the second `publish` again.

   **Clean up only after the good answer,** because you need the test token until then: delete the Worker `yourapp-bucket-test` and the test token in the account of your site, and close this terminal.

6. **Fill in your values.** Make a branch. Then open two files in `infra/cloudflare`:

   - `terraform.tfvars`: the zone id (a zone is your domain in Cloudflare; the id is on the overview page of the domain), the host name of the API (`api.yourapp.com`), and the host name of the Render URL, without `https://`. Also the name of the deploy token (step 9) and the id of the account **of your site**. The `ref` values and your user id come in items 9 and 10.
   - `backend.hcl`: the name of the bucket, and the id of the **second** account in place of `SECOND_ACCOUNT_ID`. You find it under **R2** in that account, or in the address bar after `dash.cloudflare.com/` while it is open.

   Both files are committed and hold no secret. In a public repository they show the ids of your zone, accounts and user, and the Render address of your API; the lock of step 7 refuses direct requests to it.

7. **Give the keys to this terminal only.** Open a new terminal in the folder of the repository and go to the files. All commands from here on run in this folder and this terminal.

   ```bash
   cd infra/cloudflare
   ```

   Run each line alone and paste the value when it asks. It shows nothing while you paste. First the read-only token of item 2:

   ```bash
   printf 'Paste the Cloudflare token: '; read -rs CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN
   ```

   Then the two parts of the R2 key of item 4. Their names say `AWS` because R2 speaks the language of Amazon's storage:

   ```bash
   printf 'Paste the Access Key ID: '; read -rs AWS_ACCESS_KEY_ID; echo; export AWS_ACCESS_KEY_ID
   ```

   ```bash
   printf 'Paste the Secret Access Key: '; read -rs AWS_SECRET_ACCESS_KEY; echo; export AWS_SECRET_ACCESS_KEY
   ```

   **The Origin secret comes from the Keychain**, the password store of macOS. Do this once: copy `ORIGIN_VERIFY_SECRET` from Render, run the command, and paste the value when it asks. `-w` stands last without a value, so the value does not get into the shell history.

   ```bash
   security add-generic-password -a "$USER" -s yourapp-origin-verify -w
   ```

   Then run this line in each session. It reads the value into a variable of this terminal and prints nothing. macOS can ask for your permission.

   ```bash
   export TF_VAR_origin_verify_secret="$(security find-generic-password -a "$USER" -s yourapp-origin-verify -w)"
   ```

   _Check:_ this says `ok`:

   ```bash
   [ -n "$TF_VAR_origin_verify_secret" ] && echo ok
   ```

8. **Start.** This downloads the Cloudflare provider, the part of Terraform that talks to Cloudflare, and connects to the bucket.

   ```bash
   terraform init -backend-config=backend.hcl
   ```

   _Check:_ "Terraform has been successfully initialized!"

9. **Read the ids.** These commands only read. Put your zone id into the first line:

   ```bash
   ZONE_ID="YOUR_ZONE_ID"
   ```

   ```bash
   cf() { curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/$1"; }
   cf dns_records | jq -r '.result[] | [.id, .type, .name, .content] | @tsv'
   cf rulesets | jq -r '.result[] | select(.kind == "zone") | [.id, .phase] | @tsv'
   ```

   The first list shows the DNS records. Note the id of the `api` record. The second list shows the rulesets: Cloudflare keeps all rules of one kind together in a ruleset. _Check:_ it has `http_request_late_transform` (the header rule of step 7) and `http_ratelimit` (the rate limit of step 8). Note both ids. If you made custom rules, it also has `http_request_firewall_custom`: note that id too. If it is not there, delete `rules.tf`, and the line `crawler_rule_ref` in `terraform.tfvars` and its block in `variables.tf`.

   Now the deploy token. This prints the id, the name and the rights of each of your tokens, and no value of a token:

   ```bash
   curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/user/tokens?per_page=50" | jq '.result[] | {id, name, policies: [.policies[] | {effect, resources, permission_groups: [.permission_groups[] | {id, name}]}]}'
   ```

   Find the deploy token and note its `id`. Your user id is in its `resources`, after `com.cloudflare.api.user.`. Put it into `terraform.tfvars`.

10. **Compare the rules and the token with the files.** This prints everything but the secret value. Run it for each ruleset id of item 9:

    ```bash
    RULESET_ID="ID_OF_THE_RULESET"
    cf "rulesets/$RULESET_ID" | jq '.result | {name, description, rules: [.rules[] | {ref, description, expression, action, enabled, ratelimit, headers: ((.action_parameters.headers // {}) | map_values(.operation))}]}'
    ```

    - Put the `ref` of each rule into `terraform.tfvars`. It is Cloudflare's name for the rule, and it tells Terraform that this is the same rule.
    - Compare the rest with `origin-verify.tf`, `rate-limit.tf` and `rules.tf`. Where Cloudflare shows something else, change the file, not Cloudflare. If a ruleset has a `description` that is not empty, add it beside `name`.
    - _Check:_ one rule in each ruleset. With more rules, add each to the file, or Terraform removes them later. `rules.tf` has two stricter rules as comments, with what each one costs.
    - Compare the deploy token of item 9 with `tokens.tf`. The policies, and the rights inside each, must stand in the order in which the command shows them: account, zone, user, and the ids sorted. Do not copy the order of the **Terraform** view in the dashboard: it is another one, and the plan then shows a change. If your token has other rights, write yours into the file.

11. **Write the import blocks.** Copy the example, and put the ids of item 9 into `imports.tf`: the zone id, the record id, the ruleset ids and the id of the deploy token. Without custom rules, delete the block `custom_firewall`.

    ```bash
    cp imports.tf.example imports.tf
    ```

12. **Read the plan.**

    ```bash
    terraform plan
    ```

    _Good:_ "8 to import, 0 to add, 1 to change, 0 to destroy", or 7 to import without custom rules. The one change is the header rule, with the words "The value is unchanged": Terraform only notes that the value is secret.

    _Stop when_ you see one of these:

    - Something is added or destroyed: an id in `imports.tf` or a `ref` is wrong.
    - The plan fails on the deploy token: the read-only token lacks **User** → **API Tokens** → **Read** (item 2).
    - The deploy token changes: most often only the order differs (item 10).
    - A second thing changes: the file differs from Cloudflare. Change the file until the plan is good. For example, if you chose **Full** in step 6, write `full` in place of `strict` in `settings.tf`.
    - Rules disappear: the token lacks a right of item 2, or a rule is missing in the file.
    - The header rule lacks the words "The value is unchanged": the secret in your Keychain differs from the one in Cloudflare.

13. **Import.** Read the plan once more, then type `yes`. This writes the state into the bucket. The read-only token is enough, because an import changes nothing in Cloudflare.

    ```bash
    terraform apply
    ```

14. **Prove it.** Delete `imports.tf`, because the state now knows everything, and run the plan again:

    ```bash
    rm imports.tf
    terraform plan
    ```

    _Check:_ "No changes. Your infrastructure matches the configuration."

15. **See what drift looks like.** Change one word of the rule's description in `rate-limit.tf` and run `terraform plan`. Read the difference. A warning with "403 Forbidden" is fine: the provider tries the change without making it, and the token only reads. Undo the word, and do not apply.
16. **Finish.** `git status` shows only `.tf` files, `terraform.tfvars` and `backend.hcl`. Commit, push and merge, before anybody runs `apply` again. Until the files are on `main`, a plan from `main` does not know the imported settings and says "to destroy", for example "1 to destroy" for a deploy token that you took over later. Close the terminal, so the secrets are gone from it. The copy in the Keychain stays for the next session.

**Success:** `terraform plan` shows no change, and the files are on `main`.

**If this fails:** apart from the bucket and the test of item 5, nothing in Cloudflare changes before item 13, and item 13 only imports when the plan of item 12 is good. Do not run `apply` while the plan shows anything else. Do not set `TF_LOG`, and do not share the output of `terraform show -json` or `terraform state pull`: they can print the secret.

### Changing a setting later

- **For a real change:** make a second token with the same four zone rights as **Edit** and **User** → **API Tokens** → **Read** (item 2), with a short preset as the end date, such as **7 days**. Give the keys to the terminal (item 7), with this token in place of the read-only one. Change the file, run `terraform plan`, open a pull request with it, merge, then run `terraform apply` from `main`. In a new clone run the command of item 8 first.
- **To change the rights of the deploy token,** the second token needs **User** → **API Tokens** → **Edit** in place of Read. Such a token can make tokens with other rights, so give it the shortest end date and delete it at once afterward. The value of the deploy token stays, so GitHub needs no change. Never let Terraform make the deploy token new: its value would then be in the state.
- **After an emergency change in the dashboard,** put the same change into the file, or the next `apply` undoes it.
- **A DNS record or a kind of rule that is not in the files** is left alone. To take one over, add an import block for it in `imports.tf`, and let Terraform write the file with `terraform plan -generate-config-out=generated.tf`. Keep `origin-verify.tf` in the folder, or the secret lands in the generated file in clear text. Move the new block into a file of yours without the lines that end in `= null`, delete `generated.tf`, and go on as in items 12 to 14.
- **A lost state file** costs nothing in Cloudflare. R2 keeps no old copies, so repeat items 7 to 14.
- **Updating Terraform or the provider** is by hand. Change the version limits in `versions.tf` only when needed, run these two commands, and commit the lock file `.terraform.lock.hcl`, which pins the exact provider. When Terraform itself gets a new version, change the image in `.github/workflows/ci.yml` too.

  ```bash
  terraform init -upgrade -backend-config=backend.hcl
  terraform providers lock -platform=darwin_arm64 -platform=darwin_amd64 -platform=linux_amd64 -platform=linux_arm64
  ```

### Rotating the Origin secret with Terraform

The value lives in three places: the Keychain, Render and Cloudflare. Change them in this order. Never edit the rule in the dashboard: the next `apply` would put the old value back.

1. Give the keys to a terminal (item 7), with an edit token (see above) in place of the read-only one. `terraform plan` must say "No changes".
2. Store the new value (at least 32 characters) in the Keychain. `-U` replaces the old one:

   ```bash
   security add-generic-password -a "$USER" -s yourapp-origin-verify -U -w
   ```

3. Read it into the terminal again:

   ```bash
   export TF_VAR_origin_verify_secret="$(security find-generic-password -a "$USER" -s yourapp-origin-verify -w)"
   ```

4. Prepare the change in Cloudflare. The plan shows one change, the header rule. Do not answer its question yet:

   ```bash
   terraform apply
   ```

5. Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` → paste the same value → save. Wait until the new deploy shows **Live**. Until then the old version of the API answers, and it expects the old value.
6. At once, answer `yes` in the terminal.

Between steps 5 and 6 the API refuses traffic. **Success:** `https://api.yourapp.com/api/health` shows `"database":"up"` again.

---

## Before you tell anyone the address (20 minutes)

Do this as part of the deploy, not later. A **crawler** (or bot) is a program that opens page after page, for a search engine or an AI company. Crawlers arrive on day one, without an invitation: they can find a new site within hours. When a page reads from the API, each page a crawler opens can cost a Worker request, an API answer and a database query. So a site with almost no human visitors can still use up a free plan.

### 1. Know the limits that can take the site down

Checked 2026-12-28. If a number here disagrees with the provider's page, the provider is right.

| Limit on the free plan                                                                                                                                                                                     | What happens at the limit                                                                                  | Where to see your number                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neon, network transfer** (data the database sends out): 5 GB a month per project ([source](https://neon.com/docs/introduction/plans#public-network-transfer))                                            | The database is suspended until the next billing period, or until you upgrade.                             | Neon → your project → **Overview** → **Usage** → **Network transfer** ([docs](https://neon.com/docs/introduction/monitor-usage)). It can be an hour late.                                                                    |
| **Neon, compute hours**: 100 CU-hours a month per project ([source](https://neon.com/docs/introduction/plans#compute)). A CU is a unit of database size; at the smallest size, 0.25 CU, this is 400 hours. | The database is suspended until the next billing period, or until you upgrade.                             | The same **Usage** panel → **Compute**                                                                                                                                                                                       |
| **Cloudflare, Worker requests**: 100,000 a day per account ([source](https://developers.cloudflare.com/workers/platform/limits/#daily-requests))                                                           | Visitors see **Error 1027** until midnight UTC.                                                            | Cloudflare → **Workers & Pages** → your Worker → **Metrics** → **Invocations** ([docs](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/)). It counts one Worker; add them up if you have more. |
| **Cloudflare, Worker CPU time** (time spent computing, not waiting): 10 ms per request ([source](https://developers.cloudflare.com/workers/platform/limits/#cpu-time))                                     | That one request can fail with **Error 1102**.                                                             | The same **Metrics** tab → **CPU time**                                                                                                                                                                                      |
| **Render, instance hours** (hours a free service is awake): 750 a month for all free services together ([source](https://render.com/docs/free))                                                            | All your free web services are suspended until the next month.                                             | Render → **Billing** → [**Monthly Included Usage**](https://dashboard.render.com/billing#included-usage)                                                                                                                     |
| **Render, outbound bandwidth** (data the API sends out): 5 GB a month on the Hobby plan ([source](https://render.com/docs/outbound-bandwidth))                                                             | Without a payment card, your free services stop until the next month. With a card, Render bills the extra. | The same page                                                                                                                                                                                                                |

Two of these depend on sleep. The database sleeps after 5 idle minutes and the API after 15, and a sleeping one uses no hours. Crawlers that come all day keep both awake. One API that never sleeps still fits into 750 hours, because a month has at most 744; two do not. A database that never sleeps uses up its 400 hours in about 17 days.

### 2. Turn on the usage emails

| Provider   | Email on the free plan                                                                                                                                                                                                                                                                                                                                                                                    | What to do                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Render     | **Yes**, when you come close to a limit and again when you pass it ([docs](https://render.com/docs/free)).                                                                                                                                                                                                                                                                                                | Nothing to switch on. Check that the email of your Render account is one you read.                                            |
| Neon       | **Partly documented.** Neon sends usage alerts on the free plan at 80% and 100% of storage, data transfer and compute ([changelog](https://neon.com/docs/changelog/2025-09-26)). It does not say there that they come by email. The spending notifications you can set up yourself are for paid plans only ([docs](https://neon.com/docs/introduction/plans#spending-notifications)).                     | There is no documented switch. Check that the email of your Neon account is one you read, and do not rely on the alert alone. |
| Cloudflare | **No** documented email for the daily Worker requests on the free plan. The usage notifications need a Professional plan or higher ([docs](https://developers.cloudflare.com/billing/understand/usage-based-billing/#usage-based-billing-notifications)), and the Workers email alerts watch money spent, not free requests ([docs](https://developers.cloudflare.com/billing/manage/spend-management/)). | Look at the number yourself.                                                                                                  |

Because of the gaps, put two reminders in your calendar: look at the numbers of part 1 **every day in the first week**, then **once a week**. Two days of use tell you enough: if 5 GB must last 30 days, more than about 0.17 GB a day is too much.

### 3. Decide about heavy crawlers

The website has a `robots.txt` (`apps/web/src/app/robots.ts`), a public file that tells crawlers which pages to leave out. It is a request, and a crawler can ignore it. A **custom rule** in Cloudflare is a lock: Cloudflare refuses the request before it reaches your Worker, API or database.

**What blocking costs you.** An AI assistant whose crawlers you block cannot read your site. It then does not know your site, or knows only what others wrote about it, and it does not send you visitors. If you want to be found through AI assistants, do not block their crawlers, or block only the ones that collect training data. Do not block search engines such as `Googlebot` or `bingbot`, or you disappear from the search results. This is your decision: the template sets no rule.

1. **See who visits.** The **user agent** is the name a program gives itself with each request. Wait until the site has been up for a day, then open your domain in Cloudflare:
   - **AI Crawl Control** → **Crawlers** lists each AI crawler with its requests and its data transfer. It is on all plans ([docs](https://developers.cloudflare.com/ai-crawl-control/features/analyze-ai-traffic/)).
   - **Security** → **Analytics** shows all traffic. Look for the user agents under **Top statistics** → **More top statistics** ([docs](https://developers.cloudflare.com/waf/analytics/security-analytics/)). What this list shows depends on the plan; whether the free plan shows user agents is **unverified**. The **Events** tab on the same page shows only requests that Cloudflare already blocked or challenged.
2. **Choose.** Note the names that make many requests and bring you nothing. Cloudflare has a [list of AI crawlers](https://developers.cloudflare.com/ai-crawl-control/reference/bots/) that says what each one is for: an "AI Crawler" collects content, "AI Search" builds a search index, and an "AI Assistant" opens a page because a person asked.
3. **Make the rule.** **Security** → **Security rules** → **Create rule** → **Custom rules** ([docs](https://developers.cloudflare.com/waf/custom-rules/create-dashboard/)). Name `Heavy crawlers`. Switch from the drop-down lists to the **Expression Editor**, a text box (the link may say **Edit expression**), and paste this, with your names in place of the examples:

   ```
   (http.user_agent contains "Bytespider") or (http.user_agent contains "meta-externalagent")
   ```

   Upper and lower case count. Action **Block**. **Deploy**. The free plan has 5 custom rules ([source](https://developers.cloudflare.com/waf/custom-rules/#availability)), so put all names into one.

4. **Look again after a day.** The blocked requests are in **Security** → **Analytics** → **Events**, and the numbers of part 1 grow more slowly.

A crawler can lie about its name, and new ones appear all the time. This rule does not see those. The rate limit of step 8 slows down only an address that sends many requests in a few seconds. **Bot fight mode** stays off (step 8).

To allow or block AI crawlers by purpose instead of by name, use **Security** → **Settings** → filter **Bot traffic** → **AI Crawler and Agent access policies** ([docs](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/)). It has one choice each for search, agents and training.

### 4. If the numbers still grow: two stricter rules

You do not need these on day one. In an app built from this template, the rule of part 3 was not enough: crawlers that were new or not in the list kept opening pages, and each page was built again and read the database. These two rules look at no name. Each one is a custom rule, made as in part 3, and each has a price.

**A browser check for every page.** Name `Browser check for every page`, action **Managed Challenge**. Cloudflare then checks each visitor before the request reaches your Worker, API or database. Most people pass without a click, and then not again for a while.

```
(http.host ne "api.yourapp.com" and http.request.uri.path ne "/robots.txt")
```

`robots.txt` stays open, so that crawlers can read it. The API host is left out, because a program that calls the API cannot pass the check.

What it costs:

- **Search engines and link previews get nothing.** `Googlebot`, `bingbot` and the preview of your link in a chat cannot pass. If the rule stays, your site drops out of the search results.
- **The website lines of the deploy check (step 12) fail,** because the check is a script. Its API lines still work.

So use it to stop a drain, not as a normal state. Switch it off when the number of part 1 is flat again and you removed the cause, for example with pages that are stored instead of built on each visit.

**The API answers only your website.** Name `API only for our web app`, action **Block**. Every Worker request carries the name of the domain that it belongs to, and Cloudflare compares it ([docs](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/cf.worker.upstream_zone/)). The health addresses stay open for Render and the deploy check.

```
(http.host eq "api.yourapp.com" and cf.worker.upstream_zone ne "yourapp.com" and not starts_with(http.request.uri.path, "/api/health"))
```

The Origin secret of step 7 does not do this. It only proves that a request came through your domain at Cloudflare, and anybody can send one that way.

What it costs:

- **Nothing outside your Worker can call the API:** no mobile app, no partner, no script, and also no code of your website that runs in the browser. Use the rule only when all calls come from the server side of your website.
- **The API docs of step 11 are blocked too,** also for the people you let in.
- It does not work with the website on Vercel, which is not a Worker of your domain.

_For an engineer:_ a call from the Worker to a host of the same domain normally goes straight to the origin, past all rules, also past the one that adds `X-Origin-Verify`. The API then answers 403. Before your pages call the API on the server, add `compatibilityFlags: ['global_fetch_strictly_public']` to the `defineWorker` part of `apps/web/cloudflare.config.ts` ([docs](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#global-fetch-strictly-public)). The template's own page makes no such call.

**Success:** you know where each number is, the reminders are in your calendar, and you made the rule or wrote down why you do not want one.

## Day-to-day

- **The first visit after a quiet period is slow** (about a minute): Render's free plan sleeps after 15 idle minutes. This is expected. If your pages read from the API, [storing them](#optional-stored-pages) lets a stored page skip that wait.
- **Changing the database layout:** edit `packages/db/src/schema.ts`, run `yarn db:generate`, commit the new file in `packages/db/migrations`. The next deploy applies it. The old API still runs for a moment after that, so the change must fit the old code too. To watch it, start the deploy by hand.
- **Pausing deploys:** change the repository variable `DEPLOY_ENABLED` to any value but `true`, such as `false`, or delete it. Runs by the clock and manual runs then change nothing in production; a deploy that is already running still finishes. To resume, set it to exactly `true`, then **Actions** → **Deploy** → **Run workflow**: it deploys the newest `main`, with every database change merged in the meantime. A provider that deploys on its own (Render with **Auto-Deploy** on, or Vercel) is not paused by this; pause it there.
- **A weekly look at drift** (if you did step 13): give the keys to a terminal (item 7) and run `terraform plan` in `infra/cloudflare`. It says "No changes", or it shows what someone changed in the dashboard.
- **Changing the password of `app_user`:** Neon → **Roles** → the menu of **app_user** → **Reset password**, never in the SQL Editor, because its **History** keeps the text. Then Render → **Environment** → put the new **APP connection string** into `DATABASE_URL` → save (Render redeploys). Open connections stay, but each new one with the old password fails until Render runs with the new string.
- **Rotating the Origin secret:** Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` (at least 32 characters) → save, and wait until the new deploy shows **Live**. Until then the old version of the API answers, and it expects the old value. Then, at once, update the value in the Cloudflare `Origin verify` rule. Between the two the API refuses traffic. If you did step 13, do not edit the rule in the dashboard; follow [Rotating the Origin secret with Terraform](#rotating-the-origin-secret-with-terraform).
- **Secrets live only** in Render's Environment page, GitHub's Actions secrets, and Neon. With step 13 also in your password manager, the Keychain (the Origin secret) and the Terraform state in the bucket of the second account. Never paste them into code, issues or chat.

## Optional: stored pages

You do not need this for the first deploy, and the template does not switch it on. Read it when your pages show data, get slow, or fail with **Error 1102** (the page used too much computing time).

**Why.** The website runs as a **Worker**: a small program that Cloudflare starts for each request. **CPU time** is the time that program spends computing; waiting for the API does not count. The free plan allows 10 ms per request ([limits](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)). Building ("rendering") a page with a lot of data can cost far more: in a project built from this starter it took tens of milliseconds.

**What helps.** [Workers Cache](https://developers.cloudflare.com/workers/cache/) is a store of finished answers in front of the Worker. When a page is in the store, Cloudflare sends that copy and the Worker does not run, so it uses no CPU time. The first view of each page still runs the Worker, so this does not make a heavy page cheap to build.

**What it takes.** This is a code change, for an engineer:

1. Switch the store on with `cache: { enabled: true }` in the `defineWorker` part of `apps/web/cloudflare.config.ts`.
2. Decide for each answer whether it may be stored. The Worker says so with a **response header**, a line of information sent along with the page. For example:

   ```
   Cloudflare-CDN-Cache-Control: public, max-age=86400, stale-while-revalidate=604800, stale-if-error=604800
   ```

   | Part                            | Meaning                                                                                          |
   | ------------------------------- | ------------------------------------------------------------------------------------------------ |
   | `public, max-age=86400`         | The copy is fresh for one day (86,400 seconds).                                                  |
   | `stale-while-revalidate=604800` | For 7 more days, a visitor gets the old copy at once while Cloudflare makes a new one.           |
   | `stale-if-error=604800`         | For 7 more days, the old copy also stays in use when making a new one fails with a server error. |

   Only Cloudflare reads this header, and removes it before the page goes to the browser.

   One day is what an app built from this template uses. It fits data that changes mostly with a deploy, because a deploy empties the store. The trade-off: a longer time means fewer reads of the database, but a change of the data without a deploy shows up later. With one hour, each page that somebody opens is built again up to 24 times a day. Choose a shorter time if your data changes during the day.

3. Give the web framework the same request for every visitor. See [One copy for everybody](#one-copy-for-everybody) below.

**Rules for what may be stored:**

- **Only pages that are the same for everyone.** All visitors get the same copy, and Cloudflare does not look at cookies to tell them apart. Never store a page that depends on a login, a cookie or another request header.
- **Only complete pages.** Send the header only with status 200, and only when every part of the page loaded. Otherwise a short API failure stays visible for hours.
- **Say no explicitly.** An answer without any cache header can be stored too: a 200 for 2 hours, a 404 for 3 minutes ([defaults](https://developers.cloudflare.com/workers/cache/configuration/#cache-control-semantics)). Send `Cache-Control: no-store` with everything that must not be stored.

**What changes for you afterward:**

- **A deploy empties the store.** Each new version of the Worker starts with none, so the first view of each page after a deploy is slow again.
- **Changed data shows up late.** Visitors can see the old page until its time runs out, plus one more visit. To show changed data at once, run the **Deploy** workflow again, which empties the store. First read [Before you rely on a deploy](#before-you-rely-on-a-deploy-to-empty-the-store).
- **Every request counts.** Stored pages and static files (images, styles, scripts) then count toward the 100,000 requests a day ([pricing](https://developers.cloudflare.com/workers/cache/#pricing)). One page view can be many requests.
- **Do not open all pages after each deploy to fill the store.** This is called a warm-up. In an app built from this template it used a large share of the month's free database transfer in one day, because every page read the database again after every deploy. It was removed. Let the first visitor of each page fill the store.

**Success:** open the same page twice, with the browser's developer tools on the **Network** tab. The response header `Cf-Cache-Status` says `MISS` the first time (the Worker ran) and `HIT` the second time (the stored copy).

**If this fails:** `BYPASS` means the answer was not allowed into the store, for example because it carries `no-store` or sets a cookie. A few are normal right after a deploy. See [debugging](https://developers.cloudflare.com/workers/cache/debugging/).

### One copy for everybody

A store in front of a website keeps copies apart by address, and by the request headers that the answer names in its `Vary` header. The server of the web framework ([vinext](https://vinext.dev/) 1.4.9) also reads request headers that it does **not** name there. So one visitor's request can change the stored copy for everybody:

| Request header                                                   | What it changes in the answer                                                    |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `X-Vinext-Mounted-Layouts`                                       | Leaves out the parts of the page that this visitor's browser already has.        |
| `Content-Security-Policy`, `Content-Security-Policy-Report-Only` | A nonce (a one-time password for scripts) in them is written into the HTML.      |
| `User-Agent`                                                     | Decides if the title and the description stand in the head of the page or later. |

Before you switch the store on, remove or fix them before the framework sees the request. The template starts the framework directly (`entrypoint: 'vinext/server/fetch-handler'` in `apps/web/cloudflare.config.ts`). Put a small file of your own in between, for example `apps/web/worker/index.ts`, and set `entrypoint: './worker/index.ts'`:

```ts
import handler from 'vinext/server/fetch-handler';

type Fetch = (typeof handler)['fetch'];

export default {
  async fetch(...[request, env, ctx]: Parameters<Fetch>) {
    const common = new Request(request);
    common.headers.delete('X-Vinext-Mounted-Layouts');
    common.headers.delete('Content-Security-Policy');
    common.headers.delete('Content-Security-Policy-Report-Only');
    common.headers.set('User-Agent', 'starter-web');
    // Set the headers of the rules above on this answer before you return it.
    return handler.fetch(common, env, ctx);
  },
};
```

Also set `htmlLimitedBots: /.*/` in `apps/web/next.config.ts`, so that the title is in the head for everyone. Look at this list again with each new version of vinext, because a new version can read another header.

### Before you rely on a deploy to empty the store

The website must go out **after** the API: first the new API runs, then the website is deployed. In the other order the new, empty store fills with pages made from old API answers, and they stay for a day.

**The template does not do this yet.** In `.github/workflows/deploy.yml` the jobs **Deploy API to Render** and **Deploy web to Cloudflare Workers** start at the same time, and the API job only asks Render to deploy. It does not wait for the new version. This is harmless while no page is stored. Before you switch the store on, change two things:

1. The API job waits until Render runs the new version, and fails if it does not.
2. The web job waits for the API job (`needs: api`).

When only data changed and the API keeps no copy of its own, the order does not matter.

### Coming

Storing the public answers of the API at Cloudflare too, and emptying them with each deploy, is being tested in an app built from this template. It will follow as its own pull request.

## Fallback: website on Vercel instead of Cloudflare Workers

Use this only if the Cloudflare website deploy (step 10) keeps failing. The website runs on Cloudflare Workers through [vinext](https://vinext.dev/), Cloudflare's recommended Next.js adapter, which is still in beta ([Cloudflare's Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)).

1. Sign up at [vercel.com](https://vercel.com) with GitHub. **Add New** → **Project** → import the repo. **Root Directory**: `apps/web`. Add two environment variables: `NEXT_PUBLIC_API_URL` = `https://api.yourapp.com/api` and `WEB_DOMAIN` = `yourapp.com`. **Deploy**.
2. Vercel project → **Settings** → **Domains** → add `yourapp.com` and follow its DNS instructions in Cloudflare (keep that record **DNS only**).
3. GitHub → **Settings** → **Secrets and variables** → **Actions** → **Variables**: add `WEB_HOST` = `vercel`. The deploy workflow then skips the Cloudflare website job; Vercel deploys on each push by itself. It does not obey the deployment switch or the times of step 10, so a new website can be live before the API that it needs.

Vercel's Hobby plan terms (including whether commercial use is allowed) are **unverified** here; read [vercel.com/pricing](https://vercel.com/pricing) before relying on it.
