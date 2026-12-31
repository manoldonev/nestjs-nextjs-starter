# The two ids have no value in the repository: TF_VAR_team_id and TF_VAR_project_id
# (DEPLOY.md step 13, "The settings of Vercel"). They are no secrets.
variable "team_id" {
  description = "The id of the Vercel team, under Settings of the team. A free account has one too."
  type        = string

  validation {
    condition     = startswith(var.team_id, "team_")
    error_message = "The id of a team starts with team_. Is TF_VAR_team_id set?"
  }
}

variable "project_id" {
  description = "The id of the Vercel project, under Settings of the project."
  type        = string

  validation {
    condition     = startswith(var.project_id, "prj_")
    error_message = "The id of a project starts with prj_. Is TF_VAR_project_id set?"
  }
}

# In terraform.tfvars, because it is no secret and each plan needs it.
variable "web_domain" {
  description = "The domain of the website, such as example.com. The same as WEB_DOMAIN in GitHub."
  type        = string
}
