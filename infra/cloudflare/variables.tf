variable "zone_id" {
  description = "The id of the Cloudflare zone, on the overview page of the domain."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.zone_id))
    error_message = "A zone id has 32 characters, 0-9 and a-f. Did you fill in terraform.tfvars?"
  }
}

variable "api_hostname" {
  description = "The host name of the API behind Cloudflare, such as api.example.com."
  type        = string
}

variable "render_hostname" {
  description = "The host name of the API on Render: the Render URL without https://."
  type        = string
}

variable "origin_verify_rule_ref" {
  description = "The ref of the header rule that exists in Cloudflare."
  type        = string
}

variable "rate_limit_rule_ref" {
  description = "The ref of the rate limiting rule that exists in Cloudflare."
  type        = string
}

variable "crawler_rule_ref" {
  description = "The ref of the custom rule against crawlers that exists in Cloudflare (rules.tf)."
  type        = string
}

variable "web_domain" {
  description = "The domain of the website, such as example.com. The same as WEB_DOMAIN in GitHub."
  type        = string
}

variable "website_address" {
  description = "The name that Vercel shows for the domain of the website, without the dot at the end."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-z]+\\.vercel-dns-[0-9]+\\.com$", var.website_address))
    error_message = "This is not the name that Vercel shows: project, Domains, the CNAME record. Leave out the dot at the end."
  }
}

# Never in a file of the repository: TF_VAR_origin_verify_secret (DEPLOY.md).
variable "origin_verify_secret" {
  description = "The value of the X-Origin-Verify header, the same as ORIGIN_VERIFY_SECRET of the API."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.origin_verify_secret) >= 32
    error_message = "The origin secret has at least 32 characters. Is TF_VAR_origin_verify_secret set?"
  }
}

# Only for the rule "API only for our web app" (rules.tf). Never in a file of the
# repository: TF_VAR_web_verify_secret. It stands inside the text of a rule, so a
# quote would change the rule.
# variable "web_verify_secret" {
#   description = "The value of the X-Web-Verify header, the same as WEB_VERIFY_SECRET of the website."
#   type        = string
#   sensitive   = true
#
#   validation {
#     condition     = can(regex("^[0-9A-Za-z]{32,}$", var.web_verify_secret))
#     error_message = "The web secret has at least 32 letters and digits, and nothing else. Is TF_VAR_web_verify_secret set?"
#   }
# }
