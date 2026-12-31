# The custom rules of the zone. They are your decision: if your zone has none,
# delete this file, and Terraform leaves custom rules alone. They guard the API only:
# visitors of the website go to Vercel, which has its own firewall (infra/vercel).
#
# Terraform owns ALL rules of this ruleset: a rule that is added in the
# dashboard and not in this file is removed by the next apply. `name`,
# `description` and each `ref` must be the ones in your zone. Cloudflare gives
# every rule its own `ref`; DEPLOY.md step 13, item 9, shows how to read it.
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

    # A stricter rule, off by default. If your zone has it, remove the comment signs
    # and put in its ref. To add a new one, leave out the line `ref`: Cloudflare gives
    # it one when you apply with the edit token. Read the ref afterward and put it into
    # the file.
    #
    # "API only for our web app": the origin secret only proves that a request came
    # through this zone, so anybody can still call the API host. This rule blocks every
    # call that does not carry a second secret, which the server code of the website
    # sends as the header X-Web-Verify (DEPLOY.md, "Before you tell anyone the
    # address"). The health addresses stay open for Render, the Deploy workflow and the
    # deploy check. The cost: no mobile app, partner, script or code in the browser can
    # call the API, and the API docs are blocked. Never send the header from the
    # browser: everybody could read it. Add the variable from variables.tf too.
    # {
    #   ref         = "REF_OF_THE_RULE"
    #   description = "API only for our web app"
    #   expression  = "(http.host eq \"${var.api_hostname}\" and not any(http.request.headers[\"x-web-verify\"][*] eq \"${var.web_verify_secret}\") and not starts_with(http.request.uri.path, \"/api/health\"))"
    #   action      = "block"
    #   enabled     = true
    # },
  ]
}
