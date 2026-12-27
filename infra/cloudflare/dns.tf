# The DNS record of the API (DEPLOY.md step 6). The record of the website is
# not here: the Worker's custom domain makes it (apps/web/cloudflare.config.ts).
resource "cloudflare_dns_record" "api" {
  zone_id                 = var.zone_id
  name                    = var.api_hostname
  type                    = "CNAME"
  content                 = var.render_hostname
  proxied                 = true
  ttl                     = 1 # automatic
  include_shadow_metadata = false
  tags                    = []
  settings = {
    flatten_cname = false
    ipv4_only     = false
    ipv6_only     = false
  }
}
