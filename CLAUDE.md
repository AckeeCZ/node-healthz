# node-healthz

Zero-dependency health-check library for Node.js with an Express middleware, published to npm as `node-healthz`.

## Commands

- `pnpm i` — install (pnpm enforced via `devEngines`)
- `pnpm build` — esbuild bundle to `dist/index.js` **and** `tsc` declarations; both must pass
- `pnpm test` — `node:test` via ts-node (no jest); tests live next to sources as `src/*.test.ts`

## Conventions

- Runtime has **zero dependencies** — don't add any. Express is a dev dependency for tests and demos only; the middleware stays framework-agnostic via the structural `Request`/`Response` types in `src/express.ts`.
- Formatting: prettier (`.prettierrc` — no semicolons, single quotes).
- Supported Node: 18–24 (CI matrix in `.github/workflows/test.yml`).
- Demos import from `dist/`, so build before running them. Use the `demo` skill to verify changes end-to-end.
- Changelog follows [Keep a Changelog](https://keepachangelog.com/): every notable change gets an entry under `[Unreleased]` in `CHANGELOG.md` (grouped by `Added`/`Changed`/`Fixed`/`Removed`) as part of the same commit.

## Product evolution

Use the `evolve` skill for product brainstorming. The product essence and idea ledger live in `.claude/skills/evolve/`; accepted ideas become PRDs in `.claude/prds/`.

## Releases

Use the `release` skill. Publishing a GitHub release triggers npm publish with provenance (`.github/workflows/npm-publish.yml`) — never `pnpm publish` locally.
