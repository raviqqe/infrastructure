terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.58"
    }
  }
}

resource "aws_iam_openid_connect_provider" "pulumi" {
  url            = "https://api.pulumi.com/oidc"
  client_id_list = ["aws:${var.organization}"]
}
