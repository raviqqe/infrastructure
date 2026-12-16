terraform {
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }
}

resource "github_repository" "repository" {
  name         = var.name
  description  = var.description
  homepage_url = var.homepage_url
  topics       = var.topics
  visibility   = var.private ? "private" : "public"

  allow_auto_merge            = true
  allow_merge_commit          = false
  allow_rebase_merge          = false
  allow_squash_merge          = true
  allow_update_branch         = true
  delete_branch_on_merge      = true
  has_discussions             = var.has_discussions
  has_issues                  = true
  has_projects                = true
  has_wiki                    = true
  squash_merge_commit_message = "PR_BODY"
  squash_merge_commit_title   = "PR_TITLE"

  dynamic "security_and_analysis" {
    for_each = var.private ? [] : [1]

    content {
      secret_scanning {
        status = "enabled"
      }

      secret_scanning_push_protection {
        status = "enabled"
      }
    }
  }

  lifecycle {
    # TODO Remove this when the GitHub provider removes the deprecated argument.
    ignore_changes = [pages]
  }
}

resource "github_repository_vulnerability_alerts" "repository" {
  repository = github_repository.repository.name
}
