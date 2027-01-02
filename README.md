# Infrastructure

[![GitHub Action](https://img.shields.io/github/actions/workflow/status/raviqqe/infrastructure/test.yaml?branch=main&style=flat-square)](https://github.com/raviqqe/infrastructure/actions)
[![License](https://img.shields.io/github/license/raviqqe/infrastructure.svg?style=flat-square)](UNLICENSE)

My infrastructure configuration in OpenTofu and Pulumi

## GitHub App

- Repository permissions
  - Actions: read
  - Administration: read and write
  - Environments: read and write
  - Pages: read and write
- Organization permissions
  - Administration: read and write

## GitHub App of `rerun` workflow

The `rerun` workflow uses another GitHub App to re-run workflow runs whose jobs no GitHub-hosted runner acquired.

- Repository permissions
  - Actions: read and write
  - Checks: read
- Installed on all repositories of `cloe-lang`, `ein-lang`, `pen-lang`, and `raviqqe`
- Client ID in the repository variable `RERUN_APP_CLIENT_ID`
- Private key in the repository secret `RERUN_APP_PRIVATE_KEY`

## License

[The Unlicense](UNLICENSE)
