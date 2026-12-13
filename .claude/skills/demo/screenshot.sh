#!/bin/bash
# Usage: screenshot.sh [out.png] — renders the README dashboard scenario to asset/dashboard.png.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
out="${1:-$root/asset/dashboard.png}"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
cd "$root"
pnpm build >/dev/null
pnpm exec ts-node demo/scenarios.ts >/dev/null
"$chrome" --headless=new --disable-gpu --hide-scrollbars \
  --blink-settings=preferredColorScheme=1 --force-device-scale-factor=2 \
  --window-size=560,360 --screenshot="$out" "file:///tmp/claude-node-healthz/8-readme.html" 2>/dev/null
echo "$out"
