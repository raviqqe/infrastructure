moved {
  from = module.dictionary_repository
  to   = module.englia_repository
}

module "englia_repository" {
  source = "./modules/github_repository"

  name         = "englia"
  description  = "English dictionary for English learners"
  homepage_url = "https://englia.app/"
  private      = true
}

moved {
  from = github_repository_pages.dictionary
  to   = github_repository_pages.englia
}

resource "github_repository_pages" "englia" {
  repository = module.englia_repository.name
  build_type = "workflow"
}
