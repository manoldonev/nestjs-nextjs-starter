# This resource sends the WHOLE configuration of the firewall: a rule or a setting
# that is made in the dashboard and is not in this file is removed by the next apply.
resource "vercel_firewall_config" "website" {
  project_id = var.project_id
  enabled    = true

  managed_rulesets {
    # A browser passes without a sign. Search engines that Vercel has verified pass
    # too, and only robots.txt asks them to stay away.
    bot_protection {
      action = "challenge"
      active = true
    }

    ai_bots {
      active        = true
      ai_crawlers   = { action = "deny" }
      ai_assistants = { action = "deny" }
    }
  }

  # The free plan has three rules, and one of them can limit the rate.
  rules {
    # The deploy check is a script, and a crawler must be able to read robots.txt.
    # Both are static files without data of the API. No other path belongs here.
    rule {
      name        = "Version file and robots.txt"
      description = "The deploy check and crawlers cannot pass a challenge"
      condition_group = [
        {
          conditions = [{
            type  = "path"
            op    = "eq"
            value = "/version.txt"
          }]
        },
        {
          conditions = [{
            type  = "path"
            op    = "eq"
            value = "/robots.txt"
          }]
        },
      ]
      action = {
        action = "bypass"
      }
    }

    # It counts in each region apart.
    rule {
      name = "Requests per visitor"
      condition_group = [{
        conditions = [{
          type  = "path"
          op    = "pre"
          neg   = true
          value = "/_next"
        }]
      }]
      action = {
        action = "rate_limit"
        rate_limit = {
          algo   = "fixed_window"
          window = 60
          limit  = 100
          keys   = ["ip"]
          # The answer is 429.
          action = "rate_limit"
        }
      }
    }
  }
}
