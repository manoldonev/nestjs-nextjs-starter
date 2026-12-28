# The token that the deploy workflow uses (DEPLOY.md step 9). Terraform takes it
# over by an import (imports.tf.example). The value of the token is not in these
# files and not in the state: Cloudflare shows a value only once, when a token is
# made, and an import does not make one. So never let Terraform make this token.
#
# The policies, and the rights inside each, stand in the order in which
# Cloudflare's API returns them: account, zone, user, and the ids sorted. The
# "Terraform" view of the dashboard has another order, and that one shows up as a
# change in a plan. The ids of the rights are the same for every Cloudflare user.
#
# A plan can read this token only with the right "User → API Tokens → Read".
resource "cloudflare_api_token" "deploy" {
  name = var.deploy_token_name

  policies = [
    # Account: the rights of the template "Edit Cloudflare Workers", without R2.
    {
      effect = "allow"
      permission_groups = [
        { id = "05880cd1bdc24d8bae0be2136972816b" },
        { id = "2e095cf436e2455fa62c9a9c2e18c478" },
        { id = "82c075da3f4647a2a03becd0fe240f8a" },
        { id = "8d28297797f24fb8a0c332fe0866ec89" },
        { id = "bdbcd690c763475a985e8641dddc09f7" },
        { id = "c1fde68c7bcc44588cbb6ddbc16d6480" },
        { id = "cb142f7fbc3540f0bade0cbe75f606dc" },
        { id = "e086da7e2179491d91ee5f35b3ca210a" },
        { id = "f7f0eda5697f475c90846e879bab8666" },
      ]
      resources = jsonencode({
        "com.cloudflare.api.account.${var.account_id}" = "*"
      })
    },
    # Zone: Workers Routes Edit.
    {
      effect = "allow"
      permission_groups = [
        { id = "28f4b596e7d643029c524985477ae49a" },
      ]
      resources = jsonencode({
        "com.cloudflare.api.account.zone.${var.zone_id}" = "*"
      })
    },
    # User: Memberships Read, User Details Read.
    {
      effect = "allow"
      permission_groups = [
        { id = "3518d0f75557482e952c6762d3e64903" },
        { id = "8acbe5bb0d54464ab867149d7f7cf8ac" },
      ]
      resources = jsonencode({
        "com.cloudflare.api.user.${var.user_id}" = "*"
      })
    },
  ]
}
