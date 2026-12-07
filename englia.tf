module "englia_repository" {
  source = "./modules/github_repository"

  name         = "englia"
  description  = "English dictionary for English learners"
  homepage_url = "https://englia.app/"
  private      = false
}

resource "github_repository_pages" "englia" {
  repository = module.englia_repository.name
  build_type = "workflow"
}
