terraform {
  cloud {
    hostname     = "tf.pulumi.com"
    organization = "raviqqe-org"

    workspaces {
      name = "terraform_main"
    }
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.58"
    }

    github = {
      source  = "integrations/github"
      version = "6.13.0"
    }

    google = {
      source  = "hashicorp/google"
      version = "~> 8.12"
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

provider "github" {
  owner = "raviqqe"
}

module "terraform_oidc" {
  source = "./modules/terraform_oidc"

  organization = "raviqqe-org"
}
