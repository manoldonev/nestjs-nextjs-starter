terraform {
  required_version = "~> 1.17"

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.34"
    }
  }

  # The same bucket as infra/cloudflare, with a key of its own. The bucket and the
  # address of the account are in the file of that folder:
  #   terraform init -backend-config=../cloudflare/backend.hcl
  # Why the checks are off: infra/cloudflare/versions.tf.
  backend "s3" {
    key          = "vercel/terraform.tfstate"
    region       = "auto"
    use_lockfile = true

    use_path_style              = true
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
  }
}

# The token comes from the environment variable VERCEL_API_TOKEN.
provider "vercel" {
  team = var.team_id
}
