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

variable "deploy_token_name" {
  description = "The name of the deploy token, as the page API Tokens shows it."
  type        = string
}

variable "account_id" {
  description = "The id of the Cloudflare account of your site, not of the account with the state."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "An account id has 32 characters, 0-9 and a-f. Did you fill in terraform.tfvars?"
  }
}

variable "user_id" {
  description = "The id of your Cloudflare user, from the policies of the deploy token."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.user_id))
    error_message = "A user id has 32 characters, 0-9 and a-f. Did you fill in terraform.tfvars?"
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
