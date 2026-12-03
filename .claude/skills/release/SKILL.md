---
name: release
description: Release a new version of node-healthz — changelog, version bump, tag, GitHub release (which triggers npm publish). Use when the user wants to release or publish a new version.
---

# Release

Publishing a GitHub release triggers `.github/workflows/npm-publish.yml`, which publishes to npm with provenance. Never run `pnpm publish` locally.

## Steps

1. Verify clean working tree on `master`, pull latest.
2. Run `pnpm build && pnpm test` — abort on failure.
3. Derive the new version from the user-facing `[Unreleased]` sections in `CHANGELOG.md` (semver: breaking → major, features → minor, fixes → patch); `Technical` entries never drive the bump but go into the release notes. If `[Unreleased]` is empty, stop — the changelog follows [Keep a Changelog](https://keepachangelog.com/) and entries should have landed with each change; backfill them from `git log` since the last tag first. Confirm the version with the user.
4. In `CHANGELOG.md`, move `[Unreleased]` content under `## [X.Y.Z] YYYY-MM-DD`, keeping an empty `## [Unreleased]` section on top.
5. Bump `version` in `package.json`.
6. Commit as `🔖 X.Y.Z`, tag `vX.Y.Z`.
7. **Ask the user for confirmation before pushing.**
8. `git push && git push origin vX.Y.Z`
9. `gh release create vX.Y.Z --title "vX.Y.Z" --notes "<changelog section for X.Y.Z>"`
10. Watch the publish workflow (`gh run list --workflow=npm-publish.yml`, then `gh run watch <id>`) and report the result.
