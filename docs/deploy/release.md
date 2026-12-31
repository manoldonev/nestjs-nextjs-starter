# Deploy, a red run and the way back

Read this for the first deploy (step 10), to know what a merge ships, when a deploy is red, to go back to an older version, or to ship without GitHub Actions.

- Each green merge to `main` goes live by itself, but only while the repository variable `DEPLOY_ENABLED` is exactly `true`. Why: [ADR-004](../adr/0004-website-on-vercel.md).
- **Nobody is asked first.** A merge changes the production database, then the API and the website. Your review before the merge is the approval. An urgent change goes the same way.
- **Each migration must fit the old code too,** because the old API still runs for a moment after it.
- To pause deploys: [operations.md](operations.md#pausing-deploys).

## Step 10. First deploy (15 minutes)

1. **Tell GitHub where your app runs.** In GitHub (**Settings** → **Secrets and variables** → **Actions**), add:

   | Tab           | Name                     | Value                         |
   | ------------- | ------------------------ | ----------------------------- |
   | **Secrets**   | `RENDER_DEPLOY_HOOK_URL` | the Deploy hook               |
   | **Variables** | `WEB_DOMAIN`             | `yourapp.com`                 |
   | **Variables** | `NEXT_PUBLIC_API_URL`    | `https://api.yourapp.com/api` |
   | **Variables** | `RENDER_ORIGIN_URL`      | the Render URL                |

   With the secret of step 4 these are 2 secrets and 3 variables. GitHub gets no token of Cloudflare and none of Vercel. A deploy does not need one.

2. **Switch deployments on.** On the **Variables** tab: **New repository variable**. Name `DEPLOY_ENABLED`, value `true`.
3. **Start the first one.** A variable starts nothing. GitHub → **Actions** → **CI** → the newest run on `main` → **Re-run all jobs**. Do this each time you switch deployments on. GitHub allows it for 30 days after the first run. When the newest run is older, merge a change.
4. Watch the jobs under **Deploy**: **Build the API image**, then **Apply database migrations**, then **Deploy API to Render**, then **The website may go live**. The API job waits until Render says that the new version runs, usually one to two minutes.
5. **Let Vercel wait for GitHub.** Vercel → the project → **Settings** → **Build and Deployment** → **Deployment Checks** → **Add Checks** → **GitHub**. Search for `Deploy / The website may go live` and select it, for **Production**. If the list does not have it yet, item 4 must run first. Without this check Vercel shows a new website before the API is ready, and also after a red deploy ([docs](https://vercel.com/docs/deployment-checks)).

**Success:** all jobs are green. The two of the API are skipped when it did not change, as in a first deploy when Render already runs this commit. `https://yourapp.com` shows the welcome page, and its **Check API health** button shows `"database":"up"`. Go on with [step 11](setup-finish.md).

**If this fails:** see [After a red run](#after-a-red-run).

GitHub can ask a person to approve each deploy ("required reviewers"), but on the Free, Pro and Team plans only in public repositories ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)), and the template does not set it up.

## The way of a deploy

1. CI must be green. Two merges close together go one after the other.
2. The first job of the deploy asks the live API which commit it runs, and compares the files. The API ships only when its files changed, else GitHub shows its two jobs as skipped. When the API does not answer, it ships.
3. The migration job runs each time, and changes nothing when the database is up to date.
4. Vercel builds the website at the same time. It gives the new version your domain only when **The website may go live** is green. So a red or canceled run changes nothing on the website, and neither does a run without that job, as while the switch is off.

The files behind each part: [architecture.md](../architecture.md#the-way-of-a-deploy). What protects a deploy: [security.md](../security.md#deployments).

### An old run

When somebody starts an old run again, it ships nothing and ends red with `This run is for …, and production already runs the newer commit …`. This is right. Start the newest run instead. Two cases go through: the later merges changed no file of the API, or the API does not answer.

### Render without a deploy hook

If your plan at Render has no **Deploy Hook** section, `RENDER_DEPLOY_HOOK_URL` is not set and **Auto-Deploy** is **After CI Checks Pass** (step 5). Render then deploys on its own, after each merge. This way was not tried.

- **It does not wait for the migrations,** so a new version that needs a new migration would be live before its database is ready. For a merge with a new migration, therefore:
  1. Before you merge, set **Auto-Deploy** to **Off**. Merge.
  2. When **Apply database migrations** is green, open the service in Render and press **Manual Deploy** → **Deploy latest commit**, while **Deploy API to Render** still waits.
  3. Set **Auto-Deploy** back to **After CI Checks Pass**.
- **It does not obey the switch:** Render deploys while deployments are off.
- **The API job can turn red after 14 minutes.** It waits until Render reports the new version. Render waits for all checks of the commit, and the jobs of the deploy are among them. Then both wait for each other.

## After a red run

GitHub mails the person of the merge. The website stays on the version before. Click the red job, read its last lines, fix the cause, and press **Re-run failed jobs** in that run. There is no other button for a deploy.

| What you see                                                   | What it means and what to do                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deploy** is skipped                                          | `DEPLOY_ENABLED` is not `true`, or a check before it is red.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Nothing ships. Not set yet: …`                                | It lists the secrets or variables still missing. Set them, then press **Re-run failed jobs**.                                                                                                                                                                                                                                                                                                                                                                                          |
| A red **Build the API image**                                  | The API image does not build. Nothing was changed.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| A migrate error mentioning a password or SSL                   | Re-copy the OWNER connection string into `DATABASE_URL_MIGRATIONS`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| A red **Deploy API to Render**                                 | Render did not say within 14 minutes that the new version runs, or it said that the deploy failed. Usually the old version goes on. The website waits. Open the service in Render → **Events** and read the log of the last deploy. If that deploy is live there, press **Re-run failed jobs**. If no deploy started, check the secret `RENDER_DEPLOY_HOOK_URL` (step 10, item 1). If you gave the service another name than `starter-api`, change it in `scripts/deploy-api.mjs` too. |
| A red **The website may go live** alone                        | It names the job that did not arrive.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **The website may go live** is green, and the website is old   | Look at the newest deployment in Vercel. Its build can be red or still run. After a rollback, see [The way back](#the-way-back).                                                                                                                                                                                                                                                                                                                                                       |
| All jobs are green, but your browser cannot find `yourapp.com` | Your network may still remember that the name had no address before the deploy. Try a phone with Wi-Fi off. The old answer goes away by itself, usually within 30 minutes.                                                                                                                                                                                                                                                                                                             |

## The way back

- **For everything:** revert the merge, and merge the revert. This does not undo a change of the database.
- **Faster, for the website alone:** Vercel → the project → **Overview** → **Instant Rollback**. After that [Vercel gives no new version the domain](https://vercel.com/docs/instant-rollback), also when its check is green. When the fix is merged, press **Manage** at the same place, and choose the newest version.

## An urgent fix without GitHub Actions

GitHub Actions can stand still, for example when its budget is used up. Then nothing goes live by itself. Merge the fix first, so that `main` has it. Then do only the parts that the fix changes, in this order:

1. **The database** (a new file in `packages/db/migrations`). In a clone on the newest `main`, after `yarn install`, paste this as one line. It shows nothing while you paste the connection string:

   ```bash
   printf 'Paste the OWNER connection string and press Enter: '; read -rs DATABASE_URL; echo; export DATABASE_URL; NODE_ENV=production yarn db:migrate; unset DATABASE_URL
   ```

2. **The API** (`apps/api`, `packages/db` or another package that the API uses). Render → your service → **Manual Deploy** → **Deploy latest commit**. Wait until it shows **Live**.
3. **The website**, also after a change of only the API. Vercel builds each merge without GitHub Actions. Vercel → the project → **Deployments** → the newest version of `main` → **Force Promote**. The dialog names the check that you pass over. When you use **Redeploy** instead, Vercel can ask for a code that it sends by email.

No check of CI has run, so look at the site and run `yarn deploy:check` afterwards. The next green merge goes live by itself again.

## The deploy check

It looks at the live site from the outside. Start it on GitHub ([step 12](setup-finish.md#step-12-check-everything-5-minutes)), or locally with `yarn deploy:check`: it reads the variables through the GitHub CLI, and needs a clone with the newest commits.

- **It compares the commits.** The website names its own in `/version.txt`, which the build at Vercel writes, and the API names its own in `/api/health`. The two can differ on a healthy site, because a change of only the website does not ship the API. The check fails only when a file between them should have shipped to the part that is behind. It cannot see that both are old: a red CI run on `main` says that.
- **To check the website on another address,** such as the one of Vercel, name it in front: `WEB_DOMAIN=yourapp.vercel.app yarn deploy:check`.
- **Do not run it while a deploy runs.** One part is then new and the other one old, and the check can fail wrongly. After a change of the rules in `scripts/what-ships.mjs` it can also fail until the next deploy.
- **It opens no page.** Look at `https://yourapp.com` yourself.
- **The firewall of Vercel challenges a script.** Its rule `Version file and robots.txt` lets the check read `/version.txt`. Keep it.
