# Vercel builds each merge at once, and gives the new version the domain only when
# this check of GitHub is green. A red, a canceled and a missing check hold it back,
# and a skipped one does not (a trial in December 2026 showed each case).
#
# The name is that of the call in .github/workflows/ci.yml and of the last job in
# .github/workflows/deploy.yml. scripts/deploy-chain.test.mjs compares them.
resource "vercel_project_deployment_check" "go_live" {
  project_id = var.project_id
  name       = "The website may go live"
  requires   = "deployment-url"
  blocks     = "deployment-alias"
  targets    = ["production"]

  source = {
    kind                = "git-provider"
    provider            = "github"
    external_check_name = "Deploy / The website may go live"
  }
}
