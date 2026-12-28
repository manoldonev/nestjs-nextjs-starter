terraform {
  required_version = "~> 1.17"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }

  # The state lives in a private R2 bucket. The bucket and the address of the
  # account are in backend.hcl:
  #   terraform init -backend-config=backend.hcl
  # R2 speaks the S3 protocol, so the checks that only Amazon can answer are off
  # (https://developers.cloudflare.com/terraform/advanced-topics/remote-backend/).
  backend "s3" {
    key          = "cloudflare/terraform.tfstate"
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

# The token comes from the environment variable CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
