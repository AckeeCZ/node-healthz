# node-healthz

Zero-dependency health-check library for Node.js with an Express middleware, published to npm as `node-healthz`.

## Commands

- `pnpm i` — install (pnpm enforced via `devEngines`)
- `pnpm build` — esbuild bundle to `dist/index.js` **and** `tsc` declarations; both must pass
- `pnpm test` — `node:test` via ts-node (no jest); tests live next to sources as `src/*.test.ts`

## Conventions

- Runtime has **zero dependencies** — don't add any. Express is a dev dependency for tests and demos only; the middleware stays framework-agnostic via the structural `Request`/`Response` types in `src/express.ts`.
- Formatting: prettier (`.prettierrc` — no semicolons, single quotes).
- Supported Node: 18–26 (CI matrix in `.github/workflows/test.yml`).
- Demos import from `dist/`, so build before running them. Use the `demo` skill to verify changes end-to-end.
- Commit as you go, one feature or fix per commit with its changelog entry. Don't split a finished diff afterwards.
- Use `pnpm exec`, never `npx`: `devEngines` makes npm-based runners fail with `EBADDEVENGINES`.
- Changelog follows [Keep a Changelog](https://keepachangelog.com/): every notable change gets an entry under `[Unreleased]` in `CHANGELOG.md` as part of the same commit. See below.

## Changelog entries

Entries are release notes for developers who use the library, so describe what changes for them.

- Changes users see go to `Added`, `Changed`, `Fixed`, `Removed` or `Security`. Tests, docs, demos, dev dependencies, CI and tooling, including `.claude/` skills and agents, go to `Technical`.
- Start with an imperative verb and drop the articles: "Export `MASKED` placeholder", not "The `MASKED` placeholder is now exported."
- One bullet per change, one clause, around 12 words, no trailing period, no em dashes.
- Say what changed. The reason and the mechanism belong in the commit message or the spec.
- Keep identifiers, file names and UI labels verbatim, in backticks or quotes.
- No nested bullets, no multi-sentence items, no bold inside a bullet.

## Skills

- `evolve`: product brainstorming. The essence and idea ledger live in `.claude/skills/evolve/`; accepted ideas become specs in `.claude/specs/` (local only, gitignored).
- `ship`: implement an accepted spec through its definition of done.
- `maintenance`: audit, dependencies, Node and Actions versions.
- `demo`: smoke test, README screenshot, live outage demo.
- `health-check-consultant` agent: read-only advice on health-check semantics and breaking changes.

## Releases

Use the `release` skill. Publishing a GitHub release triggers npm publish with provenance (`.github/workflows/npm-publish.yml`) — never `pnpm publish` locally.
