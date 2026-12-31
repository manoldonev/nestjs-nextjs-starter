# The address of the website. This makes no DNS record: that one is in
# infra/cloudflare/dns.tf. The domain leads to the newest version that went live.
resource "vercel_project_domain" "website" {
  project_id = var.project_id
  domain     = var.web_domain
}
