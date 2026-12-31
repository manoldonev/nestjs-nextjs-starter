# The website on Vercel

Read this to set up or change the project, variables, firewall or domain at Vercel (step 9), before you tell anyone the address of your site, to decide about crawlers, to keep answers of the API, or to move a copy that still runs on Cloudflare Workers.

After step 13, the firewall, the domain and the check before going live belong to Terraform (`infra/vercel`), and the DNS record too (`infra/cloudflare`). Change them in the files, not in the dashboard: [terraform.md](terraform.md#the-settings-of-vercel).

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

3. **The firewall.** The website is not behind Cloudflare, so nothing there checks its visitors. Menu names move around here too.

   - **Firewall** → **Rules** → **Bot Management**: set **Bot Protection** to **Challenge** and **AI Bots** to **Deny**. A browser passes without a sign. Search engines that Vercel has verified pass too. AI assistants then cannot read your site. What that costs you: [Decide about crawlers](#3-decide-about-crawlers).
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

Go on with [step 10](release.md#step-10-first-deploy-15-minutes).

## Before you tell anyone the address (20 minutes)

Do this as part of the deploy, not later. A **crawler** (or bot) is a program that opens page after page, for a search engine or an AI company. Crawlers arrive on day one, without an invitation: they can find a new site within hours. When a page reads from the API, each page a crawler opens can cost a run of a function at Vercel, an API answer and a database query. So a site with almost no human visitors can still use up a free plan.

Do the four parts in this order:

1. [Know the limits that can take the site down](limits.md#1-know-the-limits-that-can-take-the-site-down), in limits.md.
2. [Turn on the usage emails](limits.md#2-turn-on-the-usage-emails), in limits.md.
3. [Decide about crawlers](#3-decide-about-crawlers), below.
4. [If the API still gets too many calls: only your website may call it](#4-if-the-api-still-gets-too-many-calls-only-your-website-may-call-it), below. You do not need it on day one.

**Success:** you know where each number is, the reminders are in your calendar, and you decided who may read your site.

### 3. Decide about crawlers

The website has a `robots.txt` (`apps/web/src/app/robots.ts`), a public file that tells crawlers which pages to leave out. It is a request, and a crawler can ignore it. A **firewall** is a lock: it refuses the request before your code runs. There are two, because the website and the API have two ways in.

**The website: the firewall of Vercel.** Step 9 sets it strictly. A browser passes, a script does not, and AI crawlers and AI assistants are refused.

**What that costs you.** An AI assistant that cannot read your site does not know it, or knows only what others wrote about it, and it does not send you visitors. Vercel lets the search engines through that it has verified ([docs](https://vercel.com/docs/bot-management)). Other programs, such as the preview of your link in a chat, can fail. This is your decision:

- To be found through AI assistants, set **AI Assistants** to **Allow** and leave **AI Crawlers** on **Deny**.
- To let every program in, set **Bot Protection** to **Log**. Then keep an eye on the numbers of [part 1](limits.md#1-know-the-limits-that-can-take-the-site-down).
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

The Origin secret of step 7 only proves that a request came through your domain at Cloudflare, and anybody can send one that way. A second secret, which only your website knows, closes the API for everybody else.

What it costs:

- **Nothing outside your website can call the API:** no mobile app, no partner, no script, and also no code of your website that runs in the browser. Use the rule only when all calls come from the server side of your website. **The template's page is not ready for it:** its **Check API health** button still works, because the health addresses stay open, but each other call from the browser is refused.
- **The API docs of step 11 are blocked too,** also for the people you let in.

_For an engineer:_

1. In server code, send the header `X-Web-Verify` with the value of `process.env.WEB_VERIFY_SECRET`. Never name the variable `NEXT_PUBLIC_…` and never send the header from the browser: everybody could read it.
2. Make a secret of letters and digits, for example with `openssl rand -hex 32`. Put it into `WEB_VERIFY_SECRET` in Vercel, for **Production** only and marked **Sensitive**, and redeploy.
3. Then make the custom rule, name `API only for our web app`, action **Block**. The health addresses stay open for Render, the deploy and the deploy check. With step 13, use the comments in `infra/cloudflare/rules.tf` and `variables.tf` instead. Terraform then needs the value too, for each `plan` and `apply`: store it in the Keychain as `yourapp-web-verify` and read it into `TF_VAR_web_verify_secret`, with the two commands of [step 13](terraform.md#step-13-optional-keep-the-settings-in-files-1-to-2-hours), item 6.

   ```
   (http.host eq "api.yourapp.com" and not any(http.request.headers["x-web-verify"][*] eq "YOUR_WEB_SECRET") and not starts_with(http.request.uri.path, "/api/health"))
   ```

Everybody who can read the custom rules in Cloudflare can read this secret. Do not use it for anything else.

**The limits per visitor change then.** When pages read the API on the server, Cloudflare and the API see the addresses of Vercel, not of your visitors. The limit of step 8 then counts all visitors together. The firewall of Vercel is the one that still sees each visitor.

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
