# The custom rules of the zone. They are your decision: if your zone has none,
# delete this file, and Terraform leaves custom rules alone.
#
# Terraform owns ALL rules of this ruleset: a rule that is added in the
# dashboard and not in this file is removed by the next apply. `name`,
# `description` and each `ref` must be the ones in your zone. Cloudflare gives
# every rule its own `ref`; DEPLOY.md step 13, item 10, shows how to read it.
resource "cloudflare_ruleset" "custom_firewall" {
  zone_id = var.zone_id
  kind    = "zone"
  phase   = "http_request_firewall_custom"
  name    = "default"

  rules = [
    # Blocks crawlers by the name that they send. Put in your own names.
    {
      ref         = var.crawler_rule_ref
      description = "Heavy crawlers"
      expression  = "(http.user_agent contains \"Bytespider\") or (http.user_agent contains \"meta-externalagent\")"
      action      = "block"
      enabled     = true
    },

    # Two stricter rules, off by default. If your zone has one, remove the
    # comment signs and put in its ref. To add a new one, leave out the line
    # `ref`: Cloudflare gives it one when you apply with the edit token. Read the
    # ref afterward and put it into the file.
    #
    # "Browser check for every page": every request for a page gets a Managed
    # Challenge, so no crawler or script reaches the web app, the API or the
    # database. People pass it once. The cost: search engines and link previews
    # get nothing, and the website lines of the deploy check fail. Use it to
    # stop a drain, and relax it later. robots.txt stays open. The API host is
    # left out, because a program that calls the API cannot pass a challenge.
    # {
    #   ref         = "REF_OF_THE_RULE"
    #   description = "Browser check for every page"
    #   expression  = "(http.host ne \"${var.api_hostname}\" and http.request.uri.path ne \"/robots.txt\")"
    #   action      = "managed_challenge"
    #   enabled     = true
    # },
    #
    # "API only for our web app": the origin secret only proves that a request
    # came through this zone, so anybody can still call the API host. This rule
    # blocks every call that does not come from a Worker of this zone. The health
    # addresses stay open for Render and the deploy check. The cost: no mobile
    # app, partner, script or code in the browser can call the API, and the API
    # docs are blocked. The Worker needs the compatibility flag
    # `global_fetch_strictly_public`, or its own calls go past all rules, also
    # past the header rule, and the API answers 403. Put in your domain.
    # {
    #   ref         = "REF_OF_THE_RULE"
    #   description = "API only for our web app"
    #   expression  = "(http.host eq \"${var.api_hostname}\" and cf.worker.upstream_zone ne \"yourapp.com\" and not starts_with(http.request.uri.path, \"/api/health\"))"
    #   action      = "block"
    #   enabled     = true
    # },
  ]
}
