data "github_user" "current" {
  username = ""
}

resource "github_user_ssh_key" "macbook_air_m2_secure_enclave" {
  title = "macbook-air-m2-secure-enclave"
  key   = local.ssh.public_key
}
