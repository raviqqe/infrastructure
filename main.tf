terraform {
  required_version = "~> 1.17"

  cloud {
    hostname     = "tf.pulumi.com"
    organization = "raviqqe-org"

    workspaces {
      name = "terraform_main"
    }
  }

  required_providers {
    aws = {
      source  = "aws"
      version = "~> 6.58"
    }

    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }

    google = {
      source  = "google"
      version = "~> 7.43"
    }
  }
}

provider "aws" {
  region = "us-west-2"
}

provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

provider "google" {
  project = "dev-server-199623"
  region  = "us-west1"
  zone    = "us-west1-b"
}

provider "github" {}

module "terraform_oidc" {
  source = "./modules/terraform_oidc"

  organization = "raviqqe-org"
  project      = "main"
  workspace    = "main"
}
