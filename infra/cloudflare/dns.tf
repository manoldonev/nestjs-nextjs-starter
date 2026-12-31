# The website on Vercel (DEPLOY.md step 9). Vercel shows the name in the settings of
# the project's domain, and each project has another one. At the root of a domain
# Cloudflare answers with the addresses behind the name (CNAME flattening, on each
# plan). "DNS only", because Vercel makes the certificate and has its own firewall
# (infra/vercel).
resource "cloudflare_dns_record" "website" {
  zone_id                 = var.zone_id
  name                    = var.web_domain
  type                    = "CNAME"
  content                 = var.website_address
  proxied                 = false
  ttl                     = 1 # automatic
  include_shadow_metadata = false
  tags                    = []
  settings = {
    flatten_cname = false
    ipv4_only     = false
    ipv6_only     = false
  }
}

# The DNS record of the API (DEPLOY.md step 6).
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
