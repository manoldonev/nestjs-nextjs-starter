# The rate limit of the API (DEPLOY.md step 8). Terraform owns ALL rules of this
# ruleset: a rule that is added in the dashboard and not in this file is removed
# by the next apply. `name` and `description` must be the ones in your zone
# (DEPLOY.md step 13, item 10).
resource "cloudflare_ruleset" "rate_limit" {
  zone_id = var.zone_id
  kind    = "zone"
  phase   = "http_ratelimit"
  name    = "default"

  rules = [{
    ref         = var.rate_limit_rule_ref
    description = "API burst"
    expression  = "(starts_with(http.request.uri.path, \"/api/\"))"
    action      = "block"
    enabled     = true

    ratelimit = {
      characteristics     = ["ip.src", "cf.colo.id"]
      period              = 10
      requests_per_period = 50
      mitigation_timeout  = 10
      requests_to_origin  = false
    }
  }]
}
