# Terraform: the settings of Cloudflare and Vercel in files

Read this for step 13, before you touch `infra/`, and after step 13 to change a DNS record, a rule, the SSL mode or the firewall of Vercel. The Origin secret: [operations.md](operations.md#rotating-the-origin-secret-with-terraform).

- **Only you, the operator, run Terraform,** on your own computer. Do not paste a token into a chat, an issue or a file. The tokens, their rights and the state: [security.md](../security.md#terraform).
- **`infra/cloudflare` owns** the two DNS records of the website and the API, **all** rules of the header rules, of the rate limiting rules and, if you have some, of the custom rules, the SSL/TLS mode, **Always Use HTTPS** and the minimum TLS version. The managed WAF rules, Bot fight mode and Cloudflare Access stay clicks.
- **`infra/vercel` owns** the firewall, the domain and the check of steps 9 and 10. The two settings of step 9, item 2, and the environment variables stay clicks.
- **Do not set `TF_LOG`,** and do not share the output of `terraform show -json` or `terraform state pull`: they can print the secret.

## Words

- **Terraform:** a tool that keeps the settings of a provider in files.
- **State:** Terraform's own list of what it manages, with all values, also the secret ones.
- **Import:** write an existing setting into the state. It changes nothing at the provider.
- **Plan:** show what Terraform would change.
- **Apply:** do what the plan shows.
- **Drift:** a difference between the files and the provider, such as a change made in the dashboard.

## Step 13. Optional: keep the settings in files (1 to 2 hours)

Your app is complete without this step. It takes the clicks of steps 6 to 9 over into files, so a change is reviewed like code and a change in the dashboard shows up. The items below import what exists at Cloudflare and change nothing there. What stays is a second, free Cloudflare account with a storage bucket, and new keys. Then come [the settings of Vercel](#the-settings-of-vercel).

The commands are for macOS. On another system install Terraform [as HashiCorp describes](https://developer.hashicorp.com/terraform/install), and use your own password store in place of the Keychain in item 6.

1. **Install Terraform and `jq`.**

   ```bash
   brew tap hashicorp/tap
   brew install hashicorp/tap/terraform jq
   ```

   _Check:_ `terraform version` shows 1.17 or newer.

2. **Make the read-only token.** Cloudflare → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**. Name `yourapp-terraform-read`. The form lists policies, and the pencil next to one opens it. In the **Zone policy** include only your domain, and use the search box to find four permissions: `DNS`, `Zone Settings`, `Zone WAF`, `Transform Rules`. Tick only **Read** in each row. For the end date take the longest preset up to one year. With **Custom**, look at the start date: it can be tomorrow, and until then each call fails with "Authentication error". Save the token in the password manager. It can only read, so a wrong step cannot change the site.
3. **Make a second account, and the bucket in it.** The bucket, a folder in R2 (Cloudflare's file storage), will hold the state, and with it the Origin secret. No token of your site may reach it, also not one that you make later. So it goes into an account that holds nothing else: a token that may edit Workers can reach each bucket of its account, [without a right on the bucket](https://developers.cloudflare.com/workers/authorization/workers/).

   - [Create an additional free account](https://developers.cloudflare.com/fundamentals/account/create-account/) with the same login: **Accounts** → **Create Account**. Cloudflare allows this when your login is at least seven days old. Name it, for example, `yourapp-state`.
   - Open the new account → **R2**. Switch R2 on; it can ask for a card, and the state file is far below the free 10 GB. **Create bucket** `yourapp-tfstate`. Leave public access off.

   From now on the dashboard shows the account that you opened last. The domain and the read-only token stay in the account of your site.

4. **Make the key of the bucket.** Still in the second account: **R2** → **Manage** next to **API Tokens** → **Create Account API token**, not a User API token. Right: **Object Read & Write**, only this bucket. Save the **Access Key ID** and the **Secret Access Key** in the password manager.
5. **Fill in your values.** Make a branch. Then open two files in `infra/cloudflare`:

   - `terraform.tfvars`: the zone id (a zone is your domain in Cloudflare; the id is on the overview page of the domain), the host name of the API (`api.yourapp.com`), and the host name of the Render URL, without `https://`. Also the domain of the website, and the name that Vercel shows for it (step 9, item 4), without a dot at the end. The `ref` values come in item 9.
   - `backend.hcl`: the name of the bucket, and the id of the **second** account in place of `SECOND_ACCOUNT_ID`. You find it under **R2** in that account, or in the address bar after `dash.cloudflare.com/` while it is open.

   Both files are committed and hold no secret. What they show in a public repository: [security.md](../security.md#terraform).

6. **Give the keys to this terminal only.** Open a new terminal in the folder of the repository and run `cd infra/cloudflare`. All commands from here on run in this folder and this terminal.

   Run each line alone and paste the value when it asks. It shows nothing while you paste. First the read-only token of item 2:

   ```bash
   printf 'Paste the Cloudflare token: '; read -rs CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN
   ```

   Then the two parts of the R2 key of item 4. R2 speaks the language of Amazon's storage, so the names say `AWS`:

   ```bash
   printf 'Paste the Access Key ID: '; read -rs AWS_ACCESS_KEY_ID; echo; export AWS_ACCESS_KEY_ID
   ```

   ```bash
   printf 'Paste the Secret Access Key: '; read -rs AWS_SECRET_ACCESS_KEY; echo; export AWS_SECRET_ACCESS_KEY
   ```

   **The Origin secret comes from the Keychain** of macOS. Do this once: copy `ORIGIN_VERIFY_SECRET` from Render, run the command, and paste the value when it asks. `-w` stands last without a value, so the value does not get into the shell history.

   ```bash
   security add-generic-password -a "$USER" -s yourapp-origin-verify -w
   ```

   Then run this line in each session. It prints nothing. macOS can ask for your permission.

   ```bash
   export TF_VAR_origin_verify_secret="$(security find-generic-password -a "$USER" -s yourapp-origin-verify -w)"
   ```

   _Check:_ `[ -n "$TF_VAR_origin_verify_secret" ] && echo ok` says `ok`.

7. **Start.** This downloads the part of Terraform that talks to Cloudflare, and connects to the bucket.

   ```bash
   terraform init -backend-config=backend.hcl
   ```

   _Check:_ "Terraform has been successfully initialized!"

8. **Read the ids.** These commands only read. Put your zone id into the first line:

   ```bash
   ZONE_ID="YOUR_ZONE_ID"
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

10. **Write the import blocks.** Run `cp imports.tf.example imports.tf`, and put the ids of item 8 into `imports.tf`: the zone id, the two record ids and the ruleset ids. Without custom rules, delete the block `custom_firewall`.

11. **Read the plan.** Run `terraform plan`.

    _Good:_ "8 to import, 0 to add, 1 to change, 0 to destroy", or 7 to import without custom rules. The one change is the header rule, with the words "The value is unchanged": Terraform only notes that the value is secret.

    _Stop when_ you see one of these:

    - Something is added or destroyed: an id in `imports.tf` or a `ref` is wrong.
    - A second thing changes: the file differs from Cloudflare. Change the file until the plan is good. For example, if you chose **Full** in step 6, write `full` in place of `strict` in `settings.tf`.
    - Rules disappear: the token lacks a right of item 2, or a rule is missing in the file.
    - The header rule lacks the words "The value is unchanged": the secret in your Keychain differs from the one in Cloudflare.

12. **Import.** Run `terraform apply`, read the plan once more, then type `yes`. This writes the state into the bucket. The read-only token is enough, because an import changes nothing in Cloudflare.

13. **Prove it.** Delete `imports.tf`, because the state now knows everything, and run the plan again:

    ```bash
    rm imports.tf
    terraform plan
    ```

    _Check:_ "No changes. Your infrastructure matches the configuration."

14. **See what drift looks like.** Change one word of the rule's description in `rate-limit.tf` and run `terraform plan`. Read the difference. A warning with "403 Forbidden" is fine: the token only reads. Undo the word, and do not apply.
15. **Finish.** `git status` shows only `.tf` files, `terraform.tfvars` and `backend.hcl`. Commit, push and merge, before anybody runs `apply` again. Until the files are on `main`, a plan from `main` does not know the imported settings and says "to destroy". Close the terminal, so the secrets are gone from it. The copy in the Keychain stays for the next session.

**Success:** `terraform plan` shows no change, and the files are on `main`.

**If this fails:** apart from the bucket, nothing in Cloudflare changes before item 12, and item 12 only imports when the plan of item 11 is good. Do not run `apply` while the plan shows anything else.

## The settings of Vercel

The state of `infra/vercel` lies in the same bucket, so do the items above first.

1. **Make a token** at [vercel.com/account/tokens](https://vercel.com/account/tokens). **Scope** is your team (a free account has one too), then **All Projects**, with a short expiration. With a token for one project Terraform stops with `team_unauthorized`, because it reads the team first. Save it in the password manager.
2. **Give the keys to a new terminal** in the folder of the repository: the two parts of the R2 key with the lines of step 13, item 6, and this token:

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

## Changing a setting later

The items are those of step 13.

- **For a real change:** make a second token with the same four rights as **Edit** (item 2), with a short preset as the end date, such as **7 days**. Give the keys to the terminal (item 6), with this token in place of the read-only one. Change the file, run `terraform plan`, open a pull request with it, merge, then run `terraform apply` from `main`. In a new clone run the command of item 7 first.
- **After an emergency change in the dashboard,** put the same change into the file, or the next `apply` undoes it.
- **A DNS record or a kind of rule that is not in the files** is left alone. To take one over, add an import block for it in `imports.tf`, and let Terraform write the file with `terraform plan -generate-config-out=generated.tf`. Keep `origin-verify.tf` in the folder, or the secret lands in the generated file in clear text. Move the new block into a file of yours without the lines that end in `= null`, delete `generated.tf`, and go on as in items 11 to 13.
- **For a new Origin secret,** follow [Rotating the Origin secret with Terraform](operations.md#rotating-the-origin-secret-with-terraform).
- **A lost state file** costs nothing in Cloudflare. R2 keeps no old copies, so repeat items 6 to 13.
- **Updating Terraform or the provider** is by hand. Change the version limits in `versions.tf` only when needed, run these two commands, and commit the lock file `.terraform.lock.hcl`, which pins the exact provider. When Terraform itself gets a new version, change the image in `.github/workflows/ci.yml` too.

  ```bash
  terraform init -upgrade -backend-config=backend.hcl
  terraform providers lock -platform=darwin_arm64 -platform=darwin_amd64 -platform=linux_amd64 -platform=linux_arm64
  ```
