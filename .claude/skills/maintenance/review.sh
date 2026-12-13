#!/bin/bash
# Usage: review.sh <out-dir> — prints a maintenance digest; raw responses land in <out-dir>.
set -uo pipefail
out="${1:?out dir}"; mkdir -p "$out"
root="$(git rev-parse --show-toplevel)"; cd "$root"
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner)
pkg=$(node -p "require('./package.json').name")

dirty=$(git status --porcelain)
[ -n "$dirty" ] && { echo "## Working tree is not clean, commit or stash before applying fixes"; echo "$dirty" | sed 's/^/  /'; echo; }

echo "## Security"
pnpm audit --json >"$out/audit.json" 2>/dev/null
node -e "const a=require('$out/audit.json').metadata?.vulnerabilities??{};console.log(Object.entries(a).filter(([,n])=>n).map(([k,n])=>k+': '+n).join(', ')||'no advisories')"

echo; echo "## Outdated dependencies"
pnpm outdated --format json 2>/dev/null | sed -n '/^{/,$p' >"$out/outdated.json"
node -e "
const breaking=(a,b)=>{const [x,y]=[a,b].map(v=>v.split('.').map(Number));return x[0]!==y[0]||(x[0]===0&&x[1]!==y[1])}
const r=Object.entries(require('$out/outdated.json')).map(([n,v])=>n+' '+v.current+' -> '+v.latest+' ('+(v.dependencyType||'dependency')+(breaking(v.current,v.latest)?', breaking':'')+')')
console.log(r.join('\n')||'all current')"

echo; echo "## Node versions"
curl -s https://endoflife.date/api/nodejs.json >"$out/node-eol.json"
matrix=$(grep -o 'node-version: \[.*\]' .github/workflows/test.yml | grep -o '[0-9]\+' | tr '\n' ' ')
echo "CI matrix: $matrix"
echo "engines: $(node -p "JSON.stringify(require('./package.json').engines ?? 'not set')")"
node -e "
const eol=require('$out/node-eol.json'); const today=new Date().toISOString().slice(0,10)
const ci='$matrix'.trim().split(' ')
for (const r of eol.filter(r=>Number(r.cycle)>=18)) {
  const dead = r.eol !== false && r.eol <= today
  const tested = ci.includes(r.cycle)
  if (dead && tested) console.log('Node '+r.cycle+' is EOL since '+r.eol+' but still in CI')
  if (!dead && !tested && r.lts && r.lts <= today) console.log('Node '+r.cycle+' is LTS and missing from CI')
}"

echo; echo "## GitHub Actions"
grep -o 'uses: [^ ]*' .github/workflows/*.yml | sort -u | sed 's/:uses: / /' | while read -r file use; do
  action=${use%@*}; ver=${use#*@}
  latest=$(gh api "repos/$action/releases/latest" -q .tag_name 2>/dev/null || echo '?')
  [ "${latest%%.*}" = "$ver" ] || [ "$latest" = "$ver" ] && echo "$(basename "$file"): $action@$ver current" || echo "$(basename "$file"): $action@$ver -> $latest"
done

echo; echo "## Last run per workflow"
for wf in .github/workflows/*.yml; do
  name=$(basename "$wf")
  gh run list --workflow "$name" --limit 1 --json conclusion,createdAt,headBranch,url >"$out/run-$name.json"
  node -e "const r=require('$out/run-$name.json')[0];console.log('$name:', r ? r.createdAt.slice(0,10)+' '+r.headBranch+' '+(r.conclusion||'running')+' '+r.url : 'no runs on record (never ran or expired)')"
done
echo "last release: $(git log -1 --format=%cs "$(git describe --tags --abbrev=0)")"

echo; echo "## Unreleased"
tag=$(git describe --tags --abbrev=0)
echo "Commits since $tag:"; git log --format='  %h %s' "$tag"..HEAD
echo "[Unreleased] entries:"; awk '/^## \[Unreleased\]/{f=1;next} f&&/^## \[/{exit} f&&/^- /{print "  "$0}' CHANGELOG.md

echo; echo "## Usage"
curl -s "https://api.npmjs.org/downloads/point/last-week/$pkg" >"$out/downloads.json"
node -e "console.log('npm downloads last week:', require('$out/downloads.json').downloads)"
echo "open issues: $(gh issue list --state open --json number -q length), open PRs: $(gh pr list --state open --json number -q length)"
