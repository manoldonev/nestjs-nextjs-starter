# Deploy your app

One recommended path, written so you can follow it without being an engineer. Plan for about **2 hours** the first time, plus up to a day of waiting if you move an existing domain.

## What you end up with

```mermaid
flowchart TD
  visitor([Visitor]) -->|yourapp.com| web[Website on Vercel]
  visitor -->|api.yourapp.com| edge[Cloudflare]
  web -.->|"api.yourapp.com, when a page reads the API on the server"| edge
  edge --> api[API on Render]
  api --> db[(Database on Neon)]
```

- **Website** runs on Vercel. The firewall of Vercel challenges bots and limits how fast one visitor can call you.
- **Cloudflare** holds your domain and sits in front of the API. It blocks known attacks, limits how fast one visitor can call you, and hides the API server's real address.
- **API** (the backend) runs as a Docker container on Render.
- **Database** is Postgres on Neon.
- **GitHub Actions** deploys each merge to `main` whose checks are green, while deployments are on (step 10).

The page of the template calls the API from the browser. The dotted line is for pages that you add later.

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
- **No commercial use on the free plan of Vercel.** Its Hobby plan is only for personal, non-commercial projects ([terms](https://vercel.com/legal/terms), section 4, read on 2026-12-30). If you earn money with the app, plan for the Pro plan.
- A **payment card**. Cloudflare asks for one to turn on its free Zero Trust plan and does not charge it. Render and Neon do not need one for their free plans.
- A **password manager** or a notes file only you can open, to keep the values you copy along the way.

## Free plan limits (checked 2026-12-20, GitHub Actions 2026-12-22, Vercel 2026-12-31)

| Service                        | What the free plan gives you                                                                                                                  | Source                                                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Render web service             | 512 MB RAM, 0.1 CPU, 750 hours a month. **Sleeps after 15 minutes with no visits; the next visit waits about 1 minute.** No shell access.     | [render.com/docs/free](https://render.com/docs/free)                                                                                        |
| Neon Postgres                  | **1 GB storage per project**, 100 compute-hours a month per project, sleeps after 5 idle minutes, 5 GB data transfer a month. No card needed. | [neon.com/pricing](https://neon.com/pricing)                                                                                                |
| Vercel Hobby                   | A month: 1,000,000 requests, 1,000,000 function calls, 4 hours of CPU, 100 GB data transfer. 100 deployments a day. Personal use only.        | [Hobby plan](https://vercel.com/docs/plans/hobby), [Limits](https://vercel.com/docs/limits)                                                 |
| Cloudflare Zero Trust (Access) | $0, up to 50 users. Needs payment details, not charged.                                                                                       | [Zero Trust plans](https://www.cloudflare.com/plans/zero-trust-services/), [setup](https://developers.cloudflare.com/cloudflare-one/setup/) |
| Cloudflare WAF                 | The "Cloudflare Free Managed Ruleset".                                                                                                        | [Managed rules](https://developers.cloudflare.com/waf/managed-rules/)                                                                       |
| Cloudflare rate limiting       | 1 rule, counted per IP address over 10 seconds.                                                                                               | [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)                                                           |
| Cloudflare Bot Fight Mode      | Free, whole-domain, no exceptions for single paths. **Leave it off** (step 8).                                                                | [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/)                                                        |
| Cloudflare Transform Rules     | Available on all plans. The number of rules on Free (10) is **unverified**.                                                                   | [Transform Rules](https://developers.cloudflare.com/rules/transform/)                                                                       |
| Render deploy hooks            | A secret URL that starts a deploy. The free plan had them on 2026-12-26.                                                                      | [Deploy hooks](https://render.com/docs/deploy-hooks)                                                                                        |
| GitHub Actions                 | Free for public repositories. Private: $12 of usage a month, which is 2,000 minutes of the standard Linux runner.                             | [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)                                               |

Free plans change often. If a number here disagrees with the provider's page, the provider is right.

---

## Step 1. Create the accounts (10 minutes)

1. **Cloudflare**: sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. **Render**: sign up at [render.com](https://render.com) with **Sign in with GitHub**.
3. **Neon**: sign up at [neon.com](https://neon.com) with **Sign in with GitHub**.
4. **Vercel**: sign up at [vercel.com](https://vercel.com) with **Continue with GitHub**, on the **Hobby** plan. Turn on two-factor login in your account settings.

An account you already have works too, however you log in to it.

**Success:** you can log in to all four.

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

If there is no **Deploy Hook** section on your plan, skip item 6 and instead set **Settings** → **Auto-Deploy** to **After CI Checks Pass**. Leave `RENDER_DEPLOY_HOOK_URL` out of step 10. Render then deploys on its own, after each merge. It does not wait for the migrations of the deploy (step 10), so a new version that needs a new migration would be live before its database is ready. For a merge with a new migration, therefore: before you merge, set **Auto-Deploy** to **Off**. Merge. When **Apply database migrations** is green, open the service in Render and press **Manual Deploy** → **Deploy latest commit**, while **Deploy API to Render** still waits. Then set **Auto-Deploy** back to **After CI Checks Pass**. This way also does not obey the deployment switch of step 10: Render deploys while deployments are off. The API job of step 10 still waits until Render reports the new version. This way was not tried: Render waits for all checks of the commit, and the jobs of the deploy are among them. Then both wait for each other, and the API job turns red after 14 minutes.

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
3. **Bot protection:** **Security** → **Settings**, filter **Bot traffic**, leave **Bot fight mode** **off**. It challenges scripts, and the deploy check (step 12) is one: with it on, the check fails on a healthy site. It can also challenge mobile apps that call your API, and it cannot be skipped for single paths. Against crawlers see [Before you tell anyone the address](#before-you-tell-anyone-the-address-20-minutes).
4. **HTTPS everywhere:** **SSL/TLS** → **Edge Certificates**: turn on **Always Use HTTPS**, set **Minimum TLS Version** to **1.2**.

**Success:** Bot fight mode is off, and each other setting shows as on/deployed.

## Step 9. Put the website on Vercel (25 minutes)

1. **Import the project.** Vercel → **Add New** → **Project** → import your repository. **Root Directory**: `apps/web`. Add these environment variables, then **Deploy**:

   | Name                           | Value                         | Why                                                   |
   | ------------------------------ | ----------------------------- | ----------------------------------------------------- |
   | `NEXT_PUBLIC_API_URL`          | `https://api.yourapp.com/api` | Where the API is. It needs a new build after a change |
   | `WEB_DOMAIN`                   | `yourapp.com`                 | The address in the links that search engines read     |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1`                           | Vercel then uses the Yarn version of `package.json`   |

   `apps/web/vercel.json` puts the functions in Frankfurt, near the API, and writes the commit into `/version.txt`. If you chose another region in steps 3 and 5, change it there.

2. **Two settings of the project.**

   - **Environment Variables** → [**Enable access to System Environment Variables**](https://vercel.com/docs/environment-variables/system-environment-variables): on. Without them `/version.txt` is empty.
   - **Settings** → **Build and Deployment** → **Root Directory** → [**Skip deployment**](https://vercel.com/docs/monorepos): **Disabled**. Then each merge makes a new version of the website, also one that changes only the API.

3. **The firewall.** The website is not behind Cloudflare, so nothing there checks its visitors. Vercel has a firewall of its own. Menu names move around here too.

   - **Firewall** → **Rules** → **Bot Management**: set **Bot Protection** to **Challenge** and **AI Bots** to **Deny**. A browser passes without a sign. Search engines that Vercel has verified pass too. AI assistants then cannot read your site. What that costs you: [Before you tell anyone the address](#before-you-tell-anyone-the-address-20-minutes).
   - **Firewall** → **Configure** → **New Rule**. Name `Version file and robots.txt`. **If** **Request Path** equals `/version.txt`, or **Request Path** equals `/robots.txt`. **Then** **Bypass**. The deploy check of step 12 is a script and cannot pass a challenge, and a crawler must be able to read `robots.txt`. Put no other address here.
   - A second **New Rule**. Name `Requests per visitor`. **If** **Request Path** **Does not start with** `/_next`. **Then** **Rate Limit**: **Fixed Window**, **60** seconds, **100** requests, key **IP**, then **Too Many Requests (429)**. The free plan has one such rule. It counts in each region apart.
   - **Review Changes** → **Publish**.
   - **Settings** → **Deployment Protection**: **Vercel Authentication** stays on with **Standard Protection**. It closes the addresses of single deployments to everybody but you.

   _Check:_ the first command shows a commit, a line of 40 letters and digits. The second one does not say `200`, and a browser shows the page:

   ```bash
   curl https://<the Vercel address>/version.txt
   curl -s -o /dev/null -w '%{http_code}\n' https://<the Vercel address>/
   ```

   A firewall rule counts at once. A changed variable counts only from the next deployment on: **Deployments** → the newest one → **⋮** → **Redeploy**.

4. **The domain.** Vercel → the project → **Domains** → add `yourapp.com`. Vercel shows a CNAME record with a value like `<id>.vercel-dns-017.com`. Each project has another one. In Cloudflare, open your domain → **DNS** → **Records**. Delete any `A` or `AAAA` record for `yourapp.com` itself. **Add record**:

   | Type  | Name | Target                      | Proxy status        |
   | ----- | ---- | --------------------------- | ------------------- |
   | CNAME | `@`  | the value that Vercel shows | **DNS only** (gray) |

   It stays gray, because Vercel makes the certificate and has its own firewall.

**Success:** `https://yourapp.com` shows the welcome page, and its **Check API health** button shows `"database":"up"`.

**If this fails:** the certificate can take some minutes. If the build is red, open it under **Deployments** and read the last lines. If `/version.txt` is empty, item 2 is missing.

## Step 10. First deploy (15 minutes)

1. **Tell GitHub where your app runs.** In GitHub (**Settings** → **Secrets and variables** → **Actions**), add:

   **Secrets** tab:

   | Name                     | Value           |
   | ------------------------ | --------------- |
   | `RENDER_DEPLOY_HOOK_URL` | the Deploy hook |

   **Variables** tab:

   | Name                  | Value                         |
   | --------------------- | ----------------------------- |
   | `WEB_DOMAIN`          | `yourapp.com`                 |
   | `NEXT_PUBLIC_API_URL` | `https://api.yourapp.com/api` |
   | `RENDER_ORIGIN_URL`   | the Render URL                |

   With the secret of step 4 these are 2 secrets and 3 variables. GitHub gets no token of Cloudflare and none of Vercel. A deploy does not need one.

2. **Switch deployments on.** On the **Variables** tab: **New repository variable**. Name `DEPLOY_ENABLED`, value `true`.
3. **Start the first one.** A variable starts nothing. GitHub → **Actions** → **CI** → the newest run on `main` → **Re-run all jobs**. Do this each time you switch deployments on. GitHub allows it for 30 days after the first run. When the newest run is older, merge a change.
4. Watch the jobs under **Deploy**: **Build the API image**, then **Apply database migrations**, then **Deploy API to Render**, then **The website may go live**. The API job waits until Render says that the new version runs, usually one to two minutes.
5. **Let Vercel wait for GitHub.** Vercel → the project → **Settings** → **Build and Deployment** → **Deployment Checks** → **Add Checks** → **GitHub**. Search for `Deploy / The website may go live` and select it, for **Production**. If the list does not have it yet, item 4 must run first. Without this check Vercel shows a new website before the API is ready, and also after a red deploy ([docs](https://vercel.com/docs/deployment-checks)).

This is the way of each merge:

```mermaid
flowchart TD
  merge([You merge into main]) --> ci
  merge --> build

  subgraph github [GitHub Actions]
    ci[CI: all checks] -->|green, and DEPLOY_ENABLED is true| image[Build the API image *]
    image --> migrate[Apply database migrations]
    migrate --> api[Deploy API to Render *]
    api --> go[The website may go live]
  end

  subgraph vercel [Vercel]
    build[Build the website] --> wait[The new version waits]
  end

  go -->|green| live([The new version gets yourapp.com])
  wait --> live
  go -->|red, or it did not run| old([The old version stays])
```

\* Only when the API changed.

From now on this runs by itself after each merge, but only while the switch is on. First CI must be green. The migration job runs each time, and changes nothing when the database is up to date. The API ships only when its files changed, else GitHub shows its two jobs as skipped. The first job asks the live API which commit it runs, and compares the files. When the API does not answer, it ships. Two merges close together go one after the other.

Vercel builds the website at the same time. It gives the new version your domain only when **The website may go live** is green. So a red or canceled run changes nothing on the website, and neither does a run without that job, as while the switch is off.

**After a red run:** GitHub mails the person of the merge. The website stays on the version before. Read the red job below, fix the cause, and press **Re-run failed jobs** in that run. There is no other button for a deploy.

**An old run:** when somebody starts one again, it ships nothing and ends red with `This run is for …, and production already runs the newer commit …`. This is right. Start the newest run instead. Two cases go through: the later merges changed no file of the API, or the API does not answer.

**An urgent change** goes the same way. When GitHub Actions does not run, see [An urgent fix without GitHub Actions](#an-urgent-fix-without-github-actions).

**Nobody is asked first:** a merge changes the production database, then the API and the website. Your review before the merge is the approval. The old API still runs for a moment after the migration, so each migration must fit the old code too.

**The way back:** revert the merge, and merge the revert. This does not undo a change of the database. For the website alone there is a faster way: Vercel → the project → **Overview** → **Instant Rollback**. After that [Vercel gives no new version the domain](https://vercel.com/docs/instant-rollback), also when its check is green. When the fix is merged, press **Manage** at the same place, and choose the newest version.

To switch deployments off, change `DEPLOY_ENABLED` to `false`, or delete it. To switch them on again, set it to `true` and do item 3. The switch holds for the website on Vercel too.

**Success:** all jobs are green. The two of the API are skipped when it did not change, as in a first deploy when Render already runs this commit. `https://yourapp.com` shows the welcome page, and its **Check API health** button shows `"database":"up"`.

**If this fails:** click the red job and read the last lines.

- **Deploy** is skipped: `DEPLOY_ENABLED` is not `true`, or a check before it is red.
- `Nothing ships. Not set yet: …` lists the secrets or variables still missing. Set them, then press **Re-run failed jobs**.
- A red **Build the API image**: the API image does not build. Nothing was changed.
- A migrate error mentioning a password or SSL: re-copy the OWNER connection string into `DATABASE_URL_MIGRATIONS`.
- A red **Deploy API to Render**: Render did not say within 14 minutes that the new version runs, or it said that the deploy failed. Usually the old version goes on. The website waits. Open the service in Render → **Events** and read the log of the last deploy. If that deploy is live there, press **Re-run failed jobs**. If no deploy started, check the secret `RENDER_DEPLOY_HOOK_URL` (item 1). If you gave the service another name than `starter-api`, change it in `scripts/deploy-api.mjs` too.
- A red **The website may go live** alone: it names the job that did not arrive.
- **The website may go live** is green, and the website is old: look at the newest deployment in Vercel. Its build can be red or still run. After a rollback, see above.
- All jobs are green, but your browser cannot find `yourapp.com`: your network may still remember that the name had no address before the deploy. Try a phone with Wi-Fi off. The old answer goes away by itself, usually within 30 minutes.

GitHub can ask a person to approve each deploy ("required reviewers"), but on the Free, Pro and Team plans only in public repositories ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)), and the template does not set it up. Why each merge goes live: [ADR-004](./docs/adr/0004-website-on-vercel.md).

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

Every `FAIL` line says what to fix. Engineers can run the same check locally with `yarn deploy:check` (it reads the variables through the GitHub CLI, and needs a clone with the newest commits).

**The commits.** A commit is one version of the code. The website names its own in `/version.txt`, which the build at Vercel writes, and the API names its own in `/api/health`. The two can differ on a healthy site, because a change of only the website does not ship the API. The check fails only when a file between them should have shipped to the part that is behind. It cannot see that both are old: a red CI run on `main` says that.

- To check the website on another address, such as the one of Vercel, name it in front: `WEB_DOMAIN=yourapp.vercel.app yarn deploy:check`.
- Do not run the check while a deploy runs. One part is then new and the other one old, and the check can fail wrongly. After a change of the rules in `scripts/what-ships.mjs` it can also fail until the next deploy.
- The check opens no page. Look at `https://yourapp.com` yourself.
- The firewall of Vercel challenges a script. Its rule `Version file and robots.txt` lets the check read `/version.txt`. Keep it.

## Step 13. Optional: keep the settings in files (1 to 2 hours)

Your app is complete without this step. Steps 6 to 9 are clicks in two dashboards, and no file records them. Terraform takes those settings over into files, `infra/cloudflare` and `infra/vercel`, so a change is reviewed like code and a change in the dashboard shows up. The items below are for Cloudflare. It imports what exists and changes nothing there. [The settings of Vercel](#the-settings-of-vercel) come after them. The only new things that stay are a second, free Cloudflare account with a storage bucket, and new keys. You run each command yourself, on your computer. Do not paste a token into a chat, an issue or a file.

After this step Terraform owns the two DNS records of the website and the API, **all** rules of the header rules, of the rate limiting rules and, if you have some, of the custom rules, the SSL/TLS mode, **Always Use HTTPS** and the minimum TLS version. The managed WAF rules, Bot fight mode and Cloudflare Access stay clicks.

The commands are for macOS. On another system install Terraform [as HashiCorp describes](https://developer.hashicorp.com/terraform/install), and use your own password store in place of the Keychain in item 6.

1. **Install Terraform and `jq`,** a tool that reads the answers of Cloudflare.

   ```bash
   brew tap hashicorp/tap
   brew install hashicorp/tap/terraform jq
   ```

   _Check:_ this shows 1.17 or newer:

   ```bash
   terraform version
   ```

2. **Make the read-only token.** Cloudflare → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**. Name `yourapp-terraform-read`. The form lists policies, and the pencil next to one opens it. In the **Zone policy** include only your domain, and use the search box to find four permissions: `DNS`, `Zone Settings`, `Zone WAF`, `Transform Rules`. Tick only **Read** in each row. For the end date take the longest preset up to one year. With **Custom**, look at the start date: it can be tomorrow, and until then each call fails with "Authentication error". Save the token in the password manager. It can only read, so a wrong step cannot change the site.
3. **Make a second account, and the bucket in it.** A bucket is a folder in R2, Cloudflare's file storage. It will hold the state, and the state holds the Origin secret. No token of your site may reach it, also not one that you make later. A token that may edit Workers can reach each bucket of its account: it can publish a Worker that is connected ("bound") to the bucket, and [Cloudflare asks for no right on the bucket](https://developers.cloudflare.com/workers/authorization/workers/). So the bucket goes into an account that holds nothing else.

   - [Create an additional free account](https://developers.cloudflare.com/fundamentals/account/create-account/) with the same login: **Accounts** → **Create Account**. Cloudflare allows this when your login is at least seven days old. Name it, for example, `yourapp-state`.
   - Open the new account → **R2**. Switch R2 on; it can ask for a card, and the state file is far below the free 10 GB. **Create bucket** `yourapp-tfstate`. Leave public access off.

   From now on the dashboard shows the account that you opened last. The domain and the read-only token stay in the account of your site.

4. **Make the key of the bucket.** Still in the second account: **R2** → **Manage** next to **API Tokens** → **Create Account API token**, not a User API token. Right: **Object Read & Write**, only this bucket. Save the **Access Key ID** and the **Secret Access Key** in the password manager.
5. **Fill in your values.** Make a branch. Then open two files in `infra/cloudflare`:

   - `terraform.tfvars`: the zone id (a zone is your domain in Cloudflare; the id is on the overview page of the domain), the host name of the API (`api.yourapp.com`), and the host name of the Render URL, without `https://`. Also the domain of the website, and the name that Vercel shows for it (step 9, item 4), without a dot at the end. The `ref` values come in item 9.
   - `backend.hcl`: the name of the bucket, and the id of the **second** account in place of `SECOND_ACCOUNT_ID`. You find it under **R2** in that account, or in the address bar after `dash.cloudflare.com/` while it is open.

   Both files are committed and hold no secret. In a public repository they show the ids of your zone and of the second account, and the Render address of your API; the lock of step 7 refuses direct requests to it.

6. **Give the keys to this terminal only.** Open a new terminal in the folder of the repository and go to the files. All commands from here on run in this folder and this terminal.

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

7. **Start.** This downloads the Cloudflare provider, the part of Terraform that talks to Cloudflare, and connects to the bucket.

   ```bash
   terraform init -backend-config=backend.hcl
   ```

   _Check:_ "Terraform has been successfully initialized!"

8. **Read the ids.** These commands only read. Put your zone id into the first line:

   ```bash
   ZONE_ID="YOUR_ZONE_ID"
   ```

   ```bash
   cf() { curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/$1"; }
   cf dns_records | jq -r '.result[] | [.id, .type, .name, .content] | @tsv'
   cf rulesets | jq -r '.result[] | select(.kind == "zone") | [.id, .phase] | @tsv'
   ```

   The first list shows the DNS records. Note the ids of the two records, for `api` and for the website. The second list shows the rulesets: Cloudflare keeps all rules of one kind together in a ruleset. _Check:_ it has `http_request_late_transform` (the header rule of step 7) and `http_ratelimit` (the rate limit of step 8). Note both ids. If you made custom rules, it also has `http_request_firewall_custom`: note that id too. If it is not there, delete `rules.tf`, and the line `crawler_rule_ref` in `terraform.tfvars` and its block in `variables.tf`.

9. **Compare the rules with the files.** This prints everything but the secret value. Run it for each ruleset id of item 8:

   ```bash
   RULESET_ID="ID_OF_THE_RULESET"
   cf "rulesets/$RULESET_ID" | jq '.result | {name, description, rules: [.rules[] | {ref, description, expression, action, enabled, ratelimit, headers: ((.action_parameters.headers // {}) | map_values(.operation))}]}'
   ```

   - Put the `ref` of each rule into `terraform.tfvars`. It is Cloudflare's name for the rule, and it tells Terraform that this is the same rule.
   - Compare the rest with `origin-verify.tf`, `rate-limit.tf` and `rules.tf`. Where Cloudflare shows something else, change the file, not Cloudflare. If a ruleset has a `description` that is not empty, add it beside `name`.
   - _Check:_ one rule in each ruleset. With more rules, add each to the file, or Terraform removes them later. `rules.tf` has a stricter rule as a comment, with what it costs.

10. **Write the import blocks.** Copy the example, and put the ids of item 8 into `imports.tf`: the zone id, the two record ids and the ruleset ids. Without custom rules, delete the block `custom_firewall`.

    ```bash
    cp imports.tf.example imports.tf
    ```

11. **Read the plan.**

    ```bash
    terraform plan
    ```

    _Good:_ "8 to import, 0 to add, 1 to change, 0 to destroy", or 7 to import without custom rules. The one change is the header rule, with the words "The value is unchanged": Terraform only notes that the value is secret.

    _Stop when_ you see one of these:

    - Something is added or destroyed: an id in `imports.tf` or a `ref` is wrong.
    - A second thing changes: the file differs from Cloudflare. Change the file until the plan is good. For example, if you chose **Full** in step 6, write `full` in place of `strict` in `settings.tf`.
    - Rules disappear: the token lacks a right of item 2, or a rule is missing in the file.
    - The header rule lacks the words "The value is unchanged": the secret in your Keychain differs from the one in Cloudflare.

12. **Import.** Read the plan once more, then type `yes`. This writes the state into the bucket. The read-only token is enough, because an import changes nothing in Cloudflare.

    ```bash
    terraform apply
    ```

13. **Prove it.** Delete `imports.tf`, because the state now knows everything, and run the plan again:

    ```bash
    rm imports.tf
    terraform plan
    ```

    _Check:_ "No changes. Your infrastructure matches the configuration."

14. **See what drift looks like.** Change one word of the rule's description in `rate-limit.tf` and run `terraform plan`. Read the difference. A warning with "403 Forbidden" is fine: the provider tries the change without making it, and the token only reads. Undo the word, and do not apply.
15. **Finish.** `git status` shows only `.tf` files, `terraform.tfvars` and `backend.hcl`. Commit, push and merge, before anybody runs `apply` again. Until the files are on `main`, a plan from `main` does not know the imported settings and says "to destroy". Close the terminal, so the secrets are gone from it. The copy in the Keychain stays for the next session.

**Success:** `terraform plan` shows no change, and the files are on `main`.

**If this fails:** apart from the bucket, nothing in Cloudflare changes before item 12, and item 12 only imports when the plan of item 11 is good. Do not run `apply` while the plan shows anything else. Do not set `TF_LOG`, and do not share the output of `terraform show -json` or `terraform state pull`: they can print the secret.

### The settings of Vercel

`infra/vercel` holds the firewall, the domain and the check of steps 9 and 10. The two settings of step 9, item 2, and the environment variables stay clicks. The state lies in the same bucket, so do the items above first.

1. **Make a token** at [vercel.com/account/tokens](https://vercel.com/account/tokens). **Scope** is your team (a free account has one too), then **All Projects**, with a short expiration. With a token for one project Terraform stops with `team_unauthorized`, because it reads the team first. Save it in the password manager.
2. **Give the keys to a new terminal** in the folder of the repository: the two parts of the R2 key with the lines of item 6 above, and this token:

   ```bash
   cd infra/vercel
   printf 'Paste the Vercel token: '; read -rs VERCEL_API_TOKEN; echo; export VERCEL_API_TOKEN
   ```

   Then the two ids. They are no secrets. Both are in Vercel under **Settings** → **General**, of the team and of the project:

   ```bash
   export TF_VAR_team_id="ID_OF_THE_TEAM" TF_VAR_project_id="ID_OF_THE_PROJECT"
   ```

3. **Put your domain** into `infra/vercel/terraform.tfvars`.
4. **Start,** with the bucket of the other folder, and copy the import blocks:

   ```bash
   terraform init -backend-config=../cloudflare/backend.hcl
   cp imports.tf.example imports.tf
   ```

   Put the ids into `imports.tf`. If you do not know the id of the check, delete its block: the apply then makes a second one.

5. **Read the plan** with `terraform plan`. The firewall is one resource, and Terraform sends all of it. So a rule that is only in the dashboard is removed. _Good:_ nothing is destroyed. A change of the firewall shows only what you chose differently from `firewall.tf`. Change the file when you want to keep your choice.
6. **Apply,** then prove it. `terraform plan` must say "No changes" at the end:

   ```bash
   terraform apply
   rm imports.tf
   terraform plan
   ```

7. If the check is now twice in the settings of Vercel, delete the one that you made by hand. Commit the files, push and merge. Close the terminal, and delete the token at Vercel. Make a new one for the next change.

### Changing a setting later

- **For a real change:** make a second token with the same four rights as **Edit** (item 2), with a short preset as the end date, such as **7 days**. Give the keys to the terminal (item 6), with this token in place of the read-only one. Change the file, run `terraform plan`, open a pull request with it, merge, then run `terraform apply` from `main`. In a new clone run the command of item 7 first.
- **After an emergency change in the dashboard,** put the same change into the file, or the next `apply` undoes it.
- **A DNS record or a kind of rule that is not in the files** is left alone. To take one over, add an import block for it in `imports.tf`, and let Terraform write the file with `terraform plan -generate-config-out=generated.tf`. Keep `origin-verify.tf` in the folder, or the secret lands in the generated file in clear text. Move the new block into a file of yours without the lines that end in `= null`, delete `generated.tf`, and go on as in items 11 to 13.
- **A lost state file** costs nothing in Cloudflare. R2 keeps no old copies, so repeat items 6 to 13.
- **Updating Terraform or the provider** is by hand. Change the version limits in `versions.tf` only when needed, run these two commands, and commit the lock file `.terraform.lock.hcl`, which pins the exact provider. When Terraform itself gets a new version, change the image in `.github/workflows/ci.yml` too.

  ```bash
  terraform init -upgrade -backend-config=backend.hcl
  terraform providers lock -platform=darwin_arm64 -platform=darwin_amd64 -platform=linux_amd64 -platform=linux_arm64
  ```

### Rotating the Origin secret with Terraform

The value lives in three places: the Keychain, Render and Cloudflare. Change them in this order. Never edit the rule in the dashboard: the next `apply` would put the old value back.

1. Give the keys to a terminal (item 6), with an edit token (see above) in place of the read-only one. `terraform plan` must say "No changes".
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

Do this as part of the deploy, not later. A **crawler** (or bot) is a program that opens page after page, for a search engine or an AI company. Crawlers arrive on day one, without an invitation: they can find a new site within hours. When a page reads from the API, each page a crawler opens can cost a run of a function at Vercel, an API answer and a database query. So a site with almost no human visitors can still use up a free plan.

### 1. Know the limits that can take the site down

Checked 2026-12-28, Vercel 2026-12-31. If a number here disagrees with the provider's page, the provider is right.

| Limit on the free plan                                                                                                                                                                                     | What happens at the limit                                                                                                  | Where to see your number                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neon, network transfer** (data the database sends out): 5 GB a month per project ([source](https://neon.com/docs/introduction/plans#public-network-transfer))                                            | The database is suspended until the next billing period, or until you upgrade.                                             | Neon → your project → **Overview** → **Usage** → **Network transfer** ([docs](https://neon.com/docs/introduction/monitor-usage)). It can be an hour late. |
| **Neon, compute hours**: 100 CU-hours a month per project ([source](https://neon.com/docs/introduction/plans#compute)). A CU is a unit of database size; at the smallest size, 0.25 CU, this is 400 hours. | The database is suspended until the next billing period, or until you upgrade.                                             | The same **Usage** panel → **Compute**                                                                                                                    |
| **Vercel, usage of the Hobby plan**: 1,000,000 requests, 1,000,000 function calls, 4 hours of CPU and 100 GB of data transfer a month ([source](https://vercel.com/docs/limits))                           | Vercel [can pause the account](https://vercel.com/docs/limits/fair-use-guidelines), and it does not start again by itself. | Vercel → your team → **Usage**                                                                                                                            |
| **Render, instance hours** (hours a free service is awake): 750 a month for all free services together ([source](https://render.com/docs/free))                                                            | All your free web services are suspended until the next month.                                                             | Render → **Billing** → [**Monthly Included Usage**](https://dashboard.render.com/billing#included-usage)                                                  |
| **Render, outbound bandwidth** (data the API sends out): 5 GB a month on the Hobby plan ([source](https://render.com/docs/outbound-bandwidth))                                                             | Without a payment card, your free services stop until the next month. With a card, Render bills the extra.                 | The same page                                                                                                                                             |

Two of these depend on sleep. The database sleeps after 5 idle minutes and the API after 15, and a sleeping one uses no hours. Crawlers that come all day keep both awake. One API that never sleeps still fits into 750 hours, because a month has at most 744; two do not. A database that never sleeps uses up its 400 hours in about 17 days.

### 2. Turn on the usage emails

| Provider | Email on the free plan                                                                                                                                                                                                                                                                                                                                                                | What to do                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Render   | **Yes**, when you come close to a limit and again when you pass it ([docs](https://render.com/docs/free)).                                                                                                                                                                                                                                                                            | Nothing to switch on. Check that the email of your Render account is one you read.                                            |
| Neon     | **Partly documented.** Neon sends usage alerts on the free plan at 80% and 100% of storage, data transfer and compute ([changelog](https://neon.com/docs/changelog/2025-09-26)). It does not say there that they come by email. The spending notifications you can set up yourself are for paid plans only ([docs](https://neon.com/docs/introduction/plans#spending-notifications)). | There is no documented switch. Check that the email of your Neon account is one you read, and do not rely on the alert alone. |
| Vercel   | We found **no** documented warning before a limit (read 2026-12-31).                                                                                                                                                                                                                                                                                                                  | Look at the number yourself.                                                                                                  |

Because of the gaps, put two reminders in your calendar: look at the numbers of part 1 **every day in the first week**, then **once a week**. Two days of use tell you enough: if 5 GB must last 30 days, more than about 0.17 GB a day is too much.

### 3. Decide about crawlers

The website has a `robots.txt` (`apps/web/src/app/robots.ts`), a public file that tells crawlers which pages to leave out. It is a request, and a crawler can ignore it. A **firewall** is a lock: it refuses the request before your code runs. There are two, because the website and the API have two ways in.

**The website: the firewall of Vercel.** Step 9 sets it strictly. A browser passes, a script does not, and AI crawlers and AI assistants are refused.

**What that costs you.** An AI assistant that cannot read your site does not know it, or knows only what others wrote about it, and it does not send you visitors. Vercel lets the search engines through that it has verified ([docs](https://vercel.com/docs/bot-management)). Other programs, such as the preview of your link in a chat, can fail. This is your decision:

- To be found through AI assistants, set **AI Assistants** to **Allow** and leave **AI Crawlers** on **Deny**.
- To let every program in, set **Bot Protection** to **Log**. Then keep an eye on the numbers of part 1.
- To see who comes, open **Firewall** in the Vercel project. It shows what each rule stopped.

After step 13, change this in `infra/vercel/firewall.tf`, not in the dashboard.

**The API: a custom rule in Cloudflare.** Crawlers can call the API host too. The **user agent** is the name a program gives itself with each request.

1. **See who visits.** Wait until the site has been up for a day, then open your domain in Cloudflare:
   - **AI Crawl Control** → **Crawlers** lists each AI crawler with its requests and its data transfer. It is on all plans ([docs](https://developers.cloudflare.com/ai-crawl-control/features/analyze-ai-traffic/)).
   - **Security** → **Analytics** shows all traffic. Look for the user agents under **Top statistics** → **More top statistics** ([docs](https://developers.cloudflare.com/waf/analytics/security-analytics/)). What this list shows depends on the plan; whether the free plan shows user agents is **unverified**.
2. **Make the rule,** if some names make many requests and bring you nothing. **Security** → **Security rules** → **Create rule** → **Custom rules** ([docs](https://developers.cloudflare.com/waf/custom-rules/create-dashboard/)). Name `Heavy crawlers`. Switch from the drop-down lists to the **Expression Editor**, a text box (the link may say **Edit expression**), and paste this, with your names in place of the examples:

   ```
   (http.user_agent contains "Bytespider") or (http.user_agent contains "meta-externalagent")
   ```

   Upper and lower case count. Action **Block**. **Deploy**. The free plan has 5 custom rules ([source](https://developers.cloudflare.com/waf/custom-rules/#availability)), so put all names into one.

A crawler can lie about its name, and new ones appear all the time. This rule does not see those. **Bot fight mode** stays off (step 8).

### 4. If the API still gets too many calls: only your website may call it

You do not need this on day one. The Origin secret of step 7 only proves that a request came through your domain at Cloudflare, and anybody can send one that way. A second secret, which only your website knows, closes the API for everybody else.

What it costs:

- **Nothing outside your website can call the API:** no mobile app, no partner, no script, and also no code of your website that runs in the browser. Use the rule only when all calls come from the server side of your website. **The template's page is not ready for it:** its **Check API health** button still works, because the health addresses stay open, but each other call from the browser is refused.
- **The API docs of step 11 are blocked too,** also for the people you let in.

_For an engineer:_

1. In server code, send the header `X-Web-Verify` with the value of `process.env.WEB_VERIFY_SECRET`. Never name the variable `NEXT_PUBLIC_…` and never send the header from the browser: everybody could read it.
2. Make a secret of letters and digits, for example with `openssl rand -hex 32`. Put it into `WEB_VERIFY_SECRET` in Vercel, for **Production** only and marked **Sensitive**, and redeploy.
3. Then make the custom rule, name `API only for our web app`, action **Block**. The health addresses stay open for Render, the deploy and the deploy check. With step 13, use the comments in `infra/cloudflare/rules.tf` and `variables.tf` instead.

   ```
   (http.host eq "api.yourapp.com" and not any(http.request.headers["x-web-verify"][*] eq "YOUR_WEB_SECRET") and not starts_with(http.request.uri.path, "/api/health"))
   ```

Everybody who can read the custom rules in Cloudflare can read this secret. Do not use it for anything else.

**The limits per visitor change then.** When pages read the API on the server, Cloudflare and the API see the addresses of Vercel, not of your visitors. The limit of step 8 then counts all visitors together. The firewall of Vercel is the one that still sees each visitor.

**Success:** you know where each number is, the reminders are in your calendar, and you decided who may read your site.

## Day-to-day

- **The first visit after a quiet period is slow** (about a minute): Render's free plan sleeps after 15 idle minutes. This is expected. If your pages read from the API, [keeping its answers](#optional-keep-the-answers-of-the-api) lets a page skip that wait.
- **Changing the database layout:** edit `packages/db/src/schema.ts`, run `yarn db:generate`, commit the new file in `packages/db/migrations`. The next deploy applies it. The old API still runs for a moment after that, so the change must fit the old code too.
- **Pausing deploys:** change the repository variable `DEPLOY_ENABLED` to any value but `true`, such as `false`, or delete it. A merge then changes nothing in production, and the website keeps its version too, because Vercel waits for a check that does not come. A deploy that is already running still finishes. To resume, set it to exactly `true` and do item 3 of step 10: it deploys the newest `main`, with every database change merged in the meantime. Render with **Auto-Deploy** on is not paused by this; pause it there.
- **A weekly look at drift** (if you did step 13): give the keys to a terminal (item 6 there, and item 2 of the settings of Vercel) and run `terraform plan` in `infra/cloudflare` and in `infra/vercel`. It says "No changes", or it shows what someone changed in the dashboard.
- **Changing the password of `app_user`:** Neon → **Roles** → the menu of **app_user** → **Reset password**, never in the SQL Editor, because its **History** keeps the text. Then Render → **Environment** → put the new **APP connection string** into `DATABASE_URL` → save (Render redeploys). Open connections stay, but each new one with the old password fails until Render runs with the new string.
- **Rotating the Origin secret:** Render → **Environment** → edit `ORIGIN_VERIFY_SECRET` (at least 32 characters) → save, and wait until the new deploy shows **Live**. Until then the old version of the API answers, and it expects the old value. Then, at once, update the value in the Cloudflare `Origin verify` rule. Between the two the API refuses traffic. If you did step 13, do not edit the rule in the dashboard; follow [Rotating the Origin secret with Terraform](#rotating-the-origin-secret-with-terraform).
- **Secrets live only** in Render's Environment page, GitHub's Actions secrets, Neon and Vercel's environment variables. With step 13 also in your password manager, the Keychain (the Origin secret) and the Terraform state in the bucket of the second account. Never paste them into code, issues or chat.

## An urgent fix without GitHub Actions

GitHub Actions can stand still, for example when its budget is used up. Then nothing goes live by itself. Merge the fix first, so that `main` has it. Then do only the parts that the fix changes, in this order:

1. **The database** (a new file in `packages/db/migrations`). In a clone on the newest `main`, after `yarn install`, paste this as one line. It shows nothing while you paste the connection string:

   ```bash
   printf 'Paste the OWNER connection string and press Enter: '; read -rs DATABASE_URL; echo; export DATABASE_URL; NODE_ENV=production yarn db:migrate; unset DATABASE_URL
   ```

2. **The API** (`apps/api` or `packages/db`). Render → your service → **Manual Deploy** → **Deploy latest commit**. Wait until it shows **Live**.
3. **The website**, also after a change of only the API. Vercel builds each merge without GitHub Actions. Vercel → the project → **Deployments** → the newest version of `main` → **Force Promote**. The dialog names the check that you pass over. When you use **Redeploy** instead, Vercel can ask for a code that it sends by email.

No check of CI has run, so look at the site and run `yarn deploy:check` afterwards. The next green merge goes live by itself again.

## Optional: keep the answers of the API

You do not need this for the first deploy, and the template's page does not read the API on the server. Read it when you add such pages.

**Why.** Without it each visit of a page asks the API, and the API asks the database. That uses up the free data transfer of Neon, and a visitor waits while Render wakes up.

**How.** This is a code change, for an engineer. Next.js keeps an answer when the call says for how long ([docs](https://nextjs.org/docs/app/api-reference/functions/fetch)):

```ts
const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/notes`, {
  next: { revalidate: 86_400 }, // one day, in seconds
  headers: { 'X-Web-Version': process.env.VERCEL_DEPLOYMENT_ID ?? 'local' },
});
```

- **Only answers that are the same for everyone.** Never keep one that depends on a login or a cookie.
- **Vercel keeps the answers also after a new deploy.** Next.js keeps answers apart by the headers of the call. `X-Web-Version` is new with each deployment, a **Redeploy** included, so it does not show what an older one kept.
- **Changed data shows up late.** After the time is over, one more visitor gets the old answer. To show changed data at once, redeploy the website in Vercel.
- **Do not open all pages after each deploy to fill the store.** In an app built from this template that used a large share of the month's free database transfer in one day.

## If your copy still runs on Cloudflare Workers

This template put the website on Cloudflare Workers until 31 December 2026. An app built from it before keeps working as it is. To move it, take over the files of the template first, then go in this order:

1. Set `DEPLOY_ENABLED` to `false`, and merge the new files.
2. Do step 9, items 1 to 3, and look at the site on its Vercel address.
3. Do step 9, item 4. The Worker holds the domain, so first remove it there: Cloudflare → **Workers & Pages** → your Worker → **Settings** → **Domains & Routes**. Between the two steps the site has no address, usually for some minutes.
4. Do step 10. The secret and the variables that it names exist already.
5. When all is good, delete what nothing uses any more: the Worker, the deploy token at Cloudflare, the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and the variable `WEB_HOST`.

**With Terraform** (step 13): the file of the deploy token is gone, so a plan wants to destroy the token. Before the first plan, take it out of the state with `terraform state rm cloudflare_api_token.deploy`. Import the new DNS record, or let the apply make it.
