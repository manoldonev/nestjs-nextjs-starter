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
- **GitHub Actions** deploys everything each time code lands on `main` and passes checks, while deployments are on (step 10).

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

## Before you start

- A **GitHub** account with this repository in it.
- A **domain name** (for example `yourapp.com`). This is the one thing that costs money, about $10 a year. Cloudflare's protection only works on a domain you control.
- A **GitHub Actions budget**, if the repository is private: [set it](./docs/ci.md#set-a-budget) (3 minutes). When the free minutes run out, checks and deploys stop, or GitHub starts to charge your card.
- **Dependabot security updates**: [turn them on](./docs/ci.md#turn-on-security-updates) (1 minute). They are a setting of your repository, so the template cannot do it for you.
- A **payment card**. Cloudflare asks for one to turn on its free Zero Trust plan and does not charge it. Render and Neon do not need one for their free plans.
- A **password manager** or a notes file only you can open, to keep the values you copy along the way.

## Free plan limits (checked 2026-12-20, GitHub Actions 2026-12-22)

| Service                        | What the free plan gives you                                                                                                                  | Source                                                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Render web service             | 512 MB RAM, 0.1 CPU, 750 hours a month. **Sleeps after 15 minutes with no visits; the next visit waits about 1 minute.** No shell access.     | [render.com/docs/free](https://render.com/docs/free)                                                                                        |
| Neon Postgres                  | **1 GB storage per project**, 100 compute-hours a month per project, sleeps after 5 idle minutes, 5 GB data transfer a month. No card needed. | [neon.com/pricing](https://neon.com/pricing)                                                                                                |
| Cloudflare Workers             | 100,000 requests a day, 10 ms CPU per request, static files free and unlimited.                                                               | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)                                                              |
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
3. Create a second, weaker user for the running app. Open **SQL Editor**, paste this, and replace `CHOOSE_A_PASSWORD` with a long random password made of letters, numbers, `-` and `_` only (other symbols break the connection string):

   ```sql
   CREATE ROLE app_user WITH LOGIN PASSWORD 'CHOOSE_A_PASSWORD';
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

4. Click **Connect** again, choose role **app_user**, turn **Connection pooling on**, copy the string. If the password shows as `****`, paste your password in its place. Save it as **APP connection string**.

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

If there is no **Deploy Hook** section on your plan, skip item 6 and instead set **Settings** → **Auto-Deploy** to **After CI Checks Pass**. Leave `RENDER_DEPLOY_HOOK_URL` out of step 9. Render then deploys on its own; the trade-off is that it may start before the migrations job finishes. This way also does not obey the deployment switch of step 10: Render deploys while deployments are off.

## Step 6. Put the API behind Cloudflare (20 minutes)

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

Cloudflare will add a secret header to every request it forwards. The API refuses requests without it.

1. In Cloudflare, open your domain → **Rules** → **Overview** → **Create rule** → **Request Header Transform Rule**.
2. Rule name: `Origin verify`.
3. **When incoming requests match**: **Custom filter expression**. Field **Hostname**, operator **equals**, value `api.yourapp.com`.
4. **Modify request header**: **Set static**. Header name `X-Origin-Verify`. Value: the Origin secret.
5. Click **Deploy**.

**Success:** `https://api.yourapp.com/api/health` now shows JSON with `"database":"up"` (it only tests the connection, so it does not wait for the migrations of step 10), while `Render URL/api/health` still shows `Forbidden`.

**If this fails:** `Forbidden` through `api.yourapp.com` means the header value does not match. Copy the Origin secret again from Render, with no spaces before or after. `"database":"down"` means the API cannot reach the database: check `DATABASE_URL` in Render against the APP connection string. Docs: [request header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/create-dashboard/).

## Step 8. Turn on Cloudflare's protection (10 minutes)

Menu names move around; search the dashboard for the bold names if you cannot find them.

1. **Managed WAF rules:** **Security** → **Settings**, filter **Web application exploits** (older menu: **Security** → **WAF** → **Managed rules**). Make sure **Cloudflare managed ruleset** (or **Cloudflare Free Managed Ruleset**) is on.
2. **Rate limiting:** **Security** → **Security rules** → **Create rule** → **Rate limiting rules** (older menu: **Security** → **WAF** → **Rate limiting rules**). Name `API burst`. When **URI Path** **starts with** `/api/`: the free plan does not offer the hostname here, and every address of the API starts with `/api/`. Under **When rate exceeds**: **50** requests, period **10 seconds**. Action **Block**, duration **10 seconds**. The free plan always counts per IP address, so there may be no field for it. Deploy.
3. **Bot protection:** **Security** → **Settings**, filter **Bot traffic**, leave **Bot fight mode** **off**. It challenges scripts, and the deploy check (step 12) is one: with it on, the check fails on a healthy site. It can also challenge mobile apps that call your API, and it cannot be skipped for single paths. Against crawlers use the rules of [Before you tell anyone the address](#before-you-tell-anyone-the-address-20-minutes).
4. **HTTPS everywhere:** **SSL/TLS** → **Edge Certificates**: turn on **Always Use HTTPS**, set **Minimum TLS Version** to **1.2**.

**Success:** Bot fight mode is off, and each other setting shows as on/deployed.

## Step 9. Connect GitHub to Cloudflare (10 minutes)

1. Cloudflare → your profile icon → **My Profile** → **API Tokens** → **Create Token** → template **Edit Cloudflare Workers** → **Use template**. Name it, for example `yourapp-deploy`. The form lists policies: click the pencil next to **Zone policy** and include only your domain, then the pencil next to **Account policy** and include only your account. Leave the rest. (An older form calls these **Zone Resources** and **Account Resources**.) **Continue to summary** → **Create Token**. Copy it (shown once).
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

From now on this runs by itself after every change that lands on `main` and passes CI, while the switch is on. **Nobody is asked first:** it changes the production database, then deploys the API and the website. Your review before the merge is the approval. Undoing a merge does not undo its database change. To stop deploys for a while, see [Pausing deploys](#day-to-day).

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

- **The first visit after a quiet period is slow** (about a minute): Render's free plan sleeps after 15 idle minutes. This is expected.
- **Changing the database layout:** edit `packages/db/src/schema.ts`, run `yarn db:generate`, commit the new file in `packages/db/migrations`. The deploy applies it.
- **Pausing deploys:** change the repository variable `DEPLOY_ENABLED` to any value but `true`, such as `false`, or delete it. Merges to `main` and manual runs then change nothing in production; a deploy that is already running still finishes. To resume, set it to exactly `true`, then **Actions** → **Deploy** → **Run workflow**: it deploys the newest `main`, with every database change merged in the meantime. A provider that deploys on its own (Render with **Auto-Deploy** on, or Vercel) is not paused by this; pause it there.
- **Rotating the Origin secret:** Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` (at least 32 characters) → save; then update the value in the Cloudflare `Origin verify` rule. The API refuses traffic for the minute in between.
- **Secrets live only** in Render's Environment page, GitHub's Actions secrets, and Neon. Never paste them into code, issues or chat.

## Fallback: website on Vercel instead of Cloudflare Workers

Use this only if the Cloudflare website deploy (step 10) keeps failing. The website runs on Cloudflare Workers through [vinext](https://vinext.dev/), Cloudflare's recommended Next.js adapter, which is still in beta ([Cloudflare's Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)).

1. Sign up at [vercel.com](https://vercel.com) with GitHub. **Add New** → **Project** → import the repo. **Root Directory**: `apps/web`. Add two environment variables: `NEXT_PUBLIC_API_URL` = `https://api.yourapp.com/api` and `WEB_DOMAIN` = `yourapp.com`. **Deploy**.
2. Vercel project → **Settings** → **Domains** → add `yourapp.com` and follow its DNS instructions in Cloudflare (keep that record **DNS only**).
3. GitHub → **Settings** → **Secrets and variables** → **Actions** → **Variables**: add `WEB_HOST` = `vercel`. The deploy workflow then skips the Cloudflare website job; Vercel deploys on each push by itself. It does not obey the deployment switch of step 10.

Vercel's Hobby plan terms (including whether commercial use is allowed) are **unverified** here; read [vercel.com/pricing](https://vercel.com/pricing) before relying on it.
