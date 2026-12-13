---
name: maintenance
description: Use when the user asks to fix pnpm audit, update dependencies, check the repo's health, bump GitHub Actions or the Node CI matrix, or asks what needs maintenance before a release (/maintenance). Collects a digest, decides fix / update / ok per finding, and applies the agreed fixes as separate commits.
---

# Maintenance

## Step 1: Collect

```bash
.claude/skills/maintenance/review.sh <scratchpad>/review
```

It prints a digest: a dirty-tree warning, audit advisories, outdated packages (`breaking` covers majors and 0.x minors), Node versions against the CI matrix and `engines`, Actions versions, the last run of each workflow, commits since the last tag against `[Unreleased]`, downloads and open issues. Raw JSON stays in the out dir; read it only to answer a specific question.

## Step 2: Decide

| Signal | Verdict |
|---|---|
| audit advisory in a runtime or dev dependency | fix |
| Node version in CI that is EOL | ask: either drop it from CI and raise `engines` (a major release, `Removed` entry), or keep testing it until the next major |
| active LTS missing from CI | fix: add it |
| Action major behind, or GitHub warns about its Node runtime | update; all Action bumps are one finding and one commit |
| dev dependency minor or patch behind | update; after a prettier bump run it on the repo and commit the reformat with it |
| `@types/node` major differs from the oldest Node in CI | fix, after any Node matrix decision |
| dev dependency `breaking` | ok, unless it fixes an advisory or Known migrations requires it; list it with its migration notes |
| commit since the last tag without an `[Unreleased]` entry | fix: backfill the entry |
| last run of a workflow failed | fix first, before anything else |
| `test.yml` last ran before the last release | update: the Node matrix didn't run for that release; push the Step 4 commits as a PR so it runs |

The runtime has zero dependencies; a fix never adds one.

## Step 3: Report and agree

One sentence with the count of fix and update findings and what needs the user's decision, then a table: finding, verdict, proposed change. Wait for the user to pick what to apply.

## Step 4: Apply

One commit per finding: change, `pnpm i`, `pnpm build && pnpm test`, the `demo` skill's `smoke.sh`, and a `Technical` entry in `CHANGELOG.md` (a `Security` entry when it fixes an advisory in what users install). Workflow changes can only be verified by CI; say so in the report.

Inside the repo, `npm view` fails with `EBADDEVENGINES`. Run it from another directory or use `curl https://registry.npmjs.org/<pkg>`.

## Known migrations

- **express 4 → 5**: tests and demos only, since the middleware relies on structural types. Check `req.query` typing and route patterns in `demo/`.
- **TypeScript majors**: run `pnpm build` and check that `dist/*.d.ts` keeps the public surface (`src/exports.test.ts`).
- **@types/node**: keep the major at the oldest Node in CI, not the latest.
- **esbuild 0.x**: each minor can break; rebuild and diff `dist/index.js` size and exports.
