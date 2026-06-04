#!/usr/bin/env bash
set -euo pipefail

if ! command -v devcontainer >/dev/null 2>&1; then
  echo "devcontainer CLI not found. Install: npm i -g @devcontainers/cli" >&2
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

devcontainer up --workspace-folder "$REPO_ROOT"
devcontainer exec --workspace-folder "$REPO_ROOT" \
  bash -c 'claude --dangerously-skip-permissions "$@"; exec $SHELL -l' -- "$@"
