data "github_user" "current" {
  username = ""
}

import {
  to = github_user_ssh_key.macbook_air_m2_secure_enclave
  id = "172065268"
}

resource "github_user_ssh_key" "macbook_air_m2_secure_enclave" {
  title = "macbook-air-m2-secure-enclave"
  key   = local.ssh.public_key
}
