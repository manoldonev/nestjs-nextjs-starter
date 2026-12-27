# The header rule that locks the API to Cloudflare (DEPLOY.md step 7). The
# provider does not mark the header value as secret, so a file that Terraform
# generates for this rule holds it in clear text. Here the value comes from a
# sensitive variable. Keep this file in the folder whenever Terraform generates
# files.
#
# Terraform owns ALL rules of this ruleset. If your zone has more header rules,
# add each to `rules`, or the next apply removes them. `name` and `description`
# must be the ones in your zone (DEPLOY.md step 13, item 10).
resource "cloudflare_ruleset" "origin_verify" {
  zone_id = var.zone_id
  kind    = "zone"
  phase   = "http_request_late_transform"
  name    = "default"

  rules = [{
    ref         = var.origin_verify_rule_ref
    description = "Origin verify"
    expression  = "(http.host eq \"${var.api_hostname}\")"
    action      = "rewrite"
    enabled     = true

    action_parameters = {
      headers = {
        "X-Origin-Verify" = {
          operation = "set"
          value     = var.origin_verify_secret
        }
      }
    }
  }]
}
