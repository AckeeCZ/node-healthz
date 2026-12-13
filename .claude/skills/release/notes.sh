#!/bin/bash
# Usage: notes.sh X.Y.Z — prints the CHANGELOG section of that version, without its heading.
set -euo pipefail
version="${1:?version}"
changelog="$(git rev-parse --show-toplevel)/CHANGELOG.md"
section=$(awk -v v="$version" '
  index($0, "## [" v "]") == 1 { found = 1; next }
  found && /^## \[/ { exit }
  found { print }
' "$changelog" | sed -e '/./,$!d' | sed -e ':a' -e '/^\n*$/{$d;N;ba' -e '}')
[ -n "$section" ] || { echo "No CHANGELOG section for $version" >&2; exit 1; }
printf '%s\n' "$section"
