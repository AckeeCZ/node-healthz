---
name: release
description: Use when the user wants to release or publish a new version of node-healthz (/release [major|minor|patch]). Moves the changelog, bumps the version, tags, and creates the GitHub release that publishes to npm.
---

# Release

Publishing a GitHub release triggers `.github/workflows/npm-publish.yml`, which tests and publishes to npm with provenance. Never run `pnpm publish` locally. Each step below is a gate: on failure, STOP and report the message, don't work around it.

## Step 1: Preflight

```bash
git branch --show-current                   # master
git fetch origin
git status --porcelain                      # other changes may stay only if the user says to leave them out
git diff --quiet HEAD -- CHANGELOG.md package.json .claude/skills/evolve/IDEAS.md   # release files clean
git rev-list HEAD..origin/master --count    # 0
git log --oneline origin/master..HEAD       # unpushed commits ship with this release; show them to the user
gh auth status
pnpm build && pnpm test
```

STOP with "Not on master", "Uncommitted changes the user didn't leave out", "Release files have uncommitted changes", "Behind origin/master, pull first", "gh not logged in" or the failing output.

## Step 2: Version

Read `[Unreleased]` in `CHANGELOG.md`. If it is empty, backfill entries from `git log $(git describe --tags --abbrev=0)..HEAD` first.

| Unreleased contains | Bump |
|---|---|
| a removed or renamed export, option or type, a changed default, a dropped Node version | major |
| `Added`, or `Changed` that keeps old code working | minor |
| only `Fixed` or `Security` | patch |
| only `Technical` | no release; ask the user |

An argument from the user overrides the table. The tag `vX.Y.Z` must not exist yet and X.Y.Z must be above `curl -s https://registry.npmjs.org/node-healthz/latest | jq -r .version`. Confirm the version with the user.

## Step 3: Changelog

1. Check every entry against "Changelog entries" in `CLAUDE.md`: imperative verb, one clause, no trailing period, correct section. These lines become the release notes, so rewrite the ones that fail and show the user before and after.
2. Move the `[Unreleased]` content under `## [X.Y.Z] - YYYY-MM-DD` and leave an empty `## [Unreleased]` above it.
3. Set `version` in `package.json`.
4. `pnpm build`, then `grep -cF 'X.Y.Z' dist/index.js` must be at least 1, because the build embeds the version.
5. `pnpm pack --dry-run` and check the file list: `dist/`, `README.md`, `LICENSE`, `package.json`, and no tests, demos or `.claude/`.
6. Show the user `.claude/skills/release/notes.sh X.Y.Z`.
7. In `.claude/specs/*.spec.md`, replace `implemented (unreleased)` with `implemented (X.Y.Z)` (local files, not committed). In `.claude/skills/evolve/IDEAS.md`, add `released in X.Y.Z` to the note of each row that changed to `implemented` since the last tag (`git diff $(git describe --tags --abbrev=0) -- .claude/skills/evolve/IDEAS.md`).

## Step 4: Commit and tag

Commit only the release files, never `-a`, so changes left out in Step 1 stay out:

```bash
git commit CHANGELOG.md package.json .claude/skills/evolve/IDEAS.md -m "🔖 X.Y.Z"
git show --stat HEAD                        # only those files
git tag -a vX.Y.Z -m "X.Y.Z"
```

Ask the user to confirm the push. Until then, undo is `git tag -d vX.Y.Z && git reset --soft HEAD~1`, which keeps all working-tree changes.

## Step 5: Publish

```bash
git push origin master && git push origin vX.Y.Z    # never --tags, never --force
.claude/skills/release/notes.sh X.Y.Z > <scratchpad>/notes.md
gh release create vX.Y.Z --title "vX.Y.Z" --notes-file <scratchpad>/notes.md
gh run list --workflow=npm-publish.yml --event release --commit "$(git rev-parse HEAD)" --limit 1
gh run watch <id> --exit-status
```

The run can take a few seconds to appear; repeat the list until it does. npm lags behind the workflow by a minute or more, so poll for up to 10 minutes, as a background command:

```bash
for _ in $(seq 60); do
  [ "$(curl -s https://registry.npmjs.org/node-healthz/latest | jq -r .version)" = X.Y.Z ] && break
  sleep 10
done
curl -s https://registry.npmjs.org/node-healthz/X.Y.Z | jq '.dist.attestations.provenance != null'
```

If the workflow fails and nothing reached npm, fix the cause and `gh run rerun <id>`. If a broken version reached npm, fix forward with a patch release. Never move or delete a pushed tag.

## Step 6: Report

```
Released X.Y.Z
- npm: https://www.npmjs.com/package/node-healthz/v/X.Y.Z (provenance: yes/no)
- GitHub: <release URL>
- Workflow: <run URL>, <warnings worth a follow-up>
```
