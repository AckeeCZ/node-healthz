# Changelog

All notable changes to this project are in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). For how to write
entries, see the changelog section in `CLAUDE.md`.

## [Unreleased]

## [2.2.1] - 2026-12-13

### Fixed
- Add space after "Failed" and "Timed out" labels in dashboard text

### Technical
- Add outage demo with Postgres replica, Redis and fake payments API to `demo` skill
- Add `ship` and `maintenance` skills and `health-check-consultant` agent
- Add smoke test and README screenshot scripts to `demo` skill
- Add preflight gates, release notes script and npm polling to `release` skill
- Rename product requirement documents to specs in `.claude/specs/`
- Run tests before npm publish and on every push to `master`
- Use standard `## [X.Y.Z] - YYYY-MM-DD` changelog headings
- Test on Node.js 26 in CI
- Upgrade GitHub Actions `checkout` and `setup-node` to v7 and `pnpm/action-setup` to v6
- Upgrade dev dependency prettier to 3.10.2
- Pin dev dependency `@types/node` to 18 to match the oldest supported Node.js
- Allow skill scripts and `pnpm exec` in Claude Code project settings

## [2.2.0] - 2026-12-03

### Added
- Add optional `appName`, `envName` and `buildVer` to JSON output and dashboard
- Show node-healthz version in JSON `version` field and dashboard footer
- Add per-check `timeout` that overrides top-level `timeout`
- Export `MASKED` placeholder that masked checks use as `output`
- Export `LatencyStatus` and named types `Check`, `ExpressOption` and `JsonResult`
- Add JSDoc with examples to exported functions and types
- Accept sync check `fn` that returns any value or throws
- Add `handler()` for Fetch API runtimes like Hono, Bun, Deno and Next.js
- Add `response()` that serializes result to Fetch `Response`
- Export `HandlerOption` and `FetchRequest` types
- Serve `application/health+json` when request sends matching `Accept` header
- Add `healthJson()` serializer and `HealthJsonResult` type

### Changed
- Add `version` and `appName` to default JSON output
- Redesign dashboard as plain page with 3D state icon, headline and summary
- Show "Running, with issues" when only optional checks fail
- Show failure reason on each dashboard row with full output on hover
- Show "output masked" instead of literal `<masked>` in dashboard
- Label only optional checks and show "medium" or "high" next to slow latency
- Show check status with glyph, text and color together, not color alone
- Follow viewer light or dark preference in dashboard
- Name state and service in dashboard `<title>`
- Show identity and node-healthz version in one-line dashboard footer
- Make dashboard self-contained with inline CSS and SVG, no CDN
- Narrow `json()` result `status` fields from `string` to literal unions
- Drop ad-hoc Error fields like `errno` and `syscall` from unmasked JSON output
- Cap unmasked output strings at 1000 characters and nesting at 5 levels
- Rewrite npm description and add liveness, readiness and kubernetes keywords

### Fixed
- Report check that throws synchronously as `ERROR` instead of crashing endpoint
- Clear timeout timer of check that throws synchronously
- Serialize thrown Error as `{ name, message, code?, cause?, errors? }` instead of `{}`
- Keep JSON response working when check output has cycles or bigints
- Show dashboard Error as `Name [code]: message` with cause chain in tip
- Show plain object output in dashboard as JSON, not `[object Object]`

### Security
- Escape check `id` and output in dashboard to prevent HTML injection

### Technical
- Rewrite README with compiling quickstart, comparison table and recipes
- Add Claude Code project config with release and demo skills
- Add `evolve` skill for product brainstorming with idea ledger and PRDs
- Remove provenance flag and public access from npm publish command
- Write changelog entries in short imperative style, technical changes apart
- Add test that pins public exports and named types
- Make latency tier test independent of machine load
- Raise TypeScript target to ES2022
- Replace README dashboard screenshot and add scenario that renders it
- Remove unused `html-preview.png`
- Share content negotiation between Express and Fetch adapters
- Add Fetch API demo
- Upgrade dev dependency express to 4.22.3 to fix `pnpm audit` advisories

## [2.1.0] - 2026-02-10

### Added
- Node.js 24 support
- Node.js 22 support

### Changed
- Switch to pnpm

## [2.0.3] - 2025-03-13

### Changed
- Refactor HTML serialization
- Upgrade dev dependencies

## [2.0.2] - 2024-10-15

### Added

- Latency status
- Latency to the HTML view
- Logo to readme

### Changed

- Upgraded dev dep express to 4.21.1

## [2.0.1] - 2024-05-31

### Added

- Reg. exp. support for custom Express.js path

## [2.0.0] - 2024-05-21

### Added
- Custom path for Express.js

### Removed
- Drop Node.js 16 support

## [2.0.0-rc.4] - 2024-05-05

### Note
- This release was made by mistake due to a configuration error with the publishing mechanism. No changes or new features are included in this version.

## [2.0.0-rc.3] - 2024-05-05

### Added
- Express.js middleware

## [2.0.0-rc.2] - 2024-05-04

### Added
- Changelog
- Tests
- ExpressJS demo
- Basic healthz functionality
- HTML and JSON preview
- Build & minification with esbuild
- GitHub actions

### Removed
- Everything