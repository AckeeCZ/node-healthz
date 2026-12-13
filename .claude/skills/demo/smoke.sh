#!/bin/bash
# Usage: smoke.sh — builds, runs both demos and the packed tarball, prints a PASS/FAIL table.
set -uo pipefail
root="$(git rev-parse --show-toplevel)"
work="$(mktemp -d)"
pids=()
cleanup() { for p in "${pids[@]}"; do kill "$p" 2>/dev/null; wait "$p" 2>/dev/null; done; rm -rf "$work"; }
trap cleanup EXIT

failed=0
row() { printf '%-4s %s\n' "$1" "$2"; [ "$1" = PASS ] || failed=1; }
expect() { # name, url, accept, expected status, pattern in body
  local code body
  body=$(curl -s -H "Accept: $3" -w '\n%{http_code}' "$2")
  code=${body##*$'\n'}; body=${body%$'\n'*}
  if [ "$code" = "$4" ] && grep -q -- "$5" <<<"$body"; then row PASS "$1"; else row FAIL "$1 (HTTP $code)"; fi
}
start() { # port, script
  if curl -s -o /dev/null "localhost:$1"; then row FAIL "port $1 already in use"; return; fi
  PORT=$1 node --require ts-node/register "$2" >"$work/$1.log" 2>&1 &
  pids+=($!)
  for _ in $(seq 1 30); do curl -s -o /dev/null "localhost:$1/healthz" && return; sleep 1; done
  row FAIL "$2 did not start, see log"; cat "$work/$1.log"
}

cd "$root"
pnpm build >"$work/build.log" 2>&1 && row PASS "build" || { row FAIL "build"; cat "$work/build.log"; exit 1; }

start 46461 demo/express-mw.ts
expect "express json" localhost:46461/healthz application/json 200 '"status":"OK"'
expect "express html" localhost:46461/healthz text/html 200 '<style>'
expect "express health+json" localhost:46461/healthz application/health+json 200 '"status":"pass"'
expect "express timeout" 'localhost:46461/healthz?timeout=5' application/json 500 '"status":"NOT_OK"'
if curl -s -H 'Accept: text/html' localhost:46461/healthz | grep -q '<script'; then row FAIL "html has no <script>"; else row PASS "html has no <script>"; fi

start 46462 demo/fetch.ts
expect "fetch json" localhost:46462/healthz application/json 200 '"appName":"fetch-demo"'
expect "fetch html" localhost:46462/healthz text/html 200 '<style>'
expect "fetch health+json" localhost:46462/healthz application/health+json 200 ':responseTime'

pnpm pack --pack-destination "$work" >/dev/null 2>&1
mkdir "$work/consumer" && cd "$work/consumer" && echo '{"name":"consumer","private":true}' >package.json
if npm i --no-audit --no-fund "$work"/node-healthz-*.tgz >/dev/null 2>&1 \
  && node -e "require('node-healthz').check({checks:[{id:'a',fn:()=>1}]}).then(r=>process.exit(r.status===require('node-healthz').Status.Healthy?0:1))" \
  && [ -f node_modules/node-healthz/dist/index.d.ts ]; then
  row PASS "tarball installs and runs on node $(node -v)"
else
  row FAIL "tarball installs and runs on node $(node -v)"
fi

exit $failed
