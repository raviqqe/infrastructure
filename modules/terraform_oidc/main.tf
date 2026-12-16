terraform {
  required_providers {
    aws = {
      source  = "aws"
      version = "~> 6.58"
    }
  }
}

resource "aws_iam_openid_connect_provider" "terraform" {
  url             = "https://app.terraform.io"
  client_id_list  = ["aws.workload.identity"]
  thumbprint_list = ["9e99a48a9960b14926bb7f3b02e22da2b0ab7280"]
}

resource "aws_iam_openid_connect_provider" "pulumi" {
  url            = "https://api.pulumi.com/oidc"
  client_id_list = ["aws:${var.organization}"]
}
