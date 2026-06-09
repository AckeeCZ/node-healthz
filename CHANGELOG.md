# Changelog

## [Unreleased]

### Changed
- JSON output is now additive: even with no identity options, responses now include `version` (node-healthz's own) and `appName` (defaulting to `'app'`). Existing fields are unchanged, but the default payload is no longer byte-identical to prior versions
- HTML dashboard: a new amber "Operational with issues" hero distinguishes a healthy service with failing optional checks from all-green; JSON output and HTTP status are unchanged (still healthy/200)
- HTML dashboard: failing checks reveal their full output in a CSS-only hover bubble; masked checks show "Check failed" with a `[MASKED]` bubble instead of the literal `<masked>` text
- HTML dashboard now opens with a full-bleed gradient status hero (green when healthy, red when unhealthy) and an overlapping stats panel showing passing / failing / slowest-check counts, replacing the lone status glyph. When an optional check fails the hero stays green but the sub-line reports the real count (e.g. "3 of 4 checks passing") so the headline never contradicts the numbers. No API change; the document stays self-contained (single inline `<style>`, no scripts, no network)
- HTML dashboard: check rows restyled (Porcelain design) and failure reasons surfaced inline instead of in a hover tooltip. Error rows show the (masked or unmasked) check output; Timeout rows show "timed out after N ms". Status is now conveyed by glyph, text, and color together, not color alone
- Rewrite README: compiling quickstart, dashboard preview, honest comparison table, and copy-paste recipes
- README: improve readability of the intro prose (plainer wording, fewer em dashes)
- HTML dashboard is now a single self-contained document — inline CSS and inline SVG glyphs replace the Bootstrap 5 + bootstrap-icons CDN `<link>`s, so it renders correctly air-gapped, offline, and under `default-src 'self'` CSP. No network requests, no API change

### Added
- Optional flat identity fields on `express()` / `check()`: `appName` (defaults to `'app'`), `envName`, and `buildVer`. They surface in both the JSON envelope and the HTML dashboard (hero eyebrow + footer build tag). All identity values are HTML-escaped before rendering
- Automatic node-healthz version stamp: the library's own version is emitted as `version` in JSON and as `node-healthz · v{version}` in the dashboard footer. Injected at build time via esbuild `--define`, with a `package.json` fallback
- Exported `MASKED` constant — the placeholder string (`'<masked>'`) used as the `output` of masked checks
- Optional per-check `timeout` that overrides the top-level `timeout` (falls back to the global, then the 5s default)
- Claude Code project config (CLAUDE.md, permission allowlist, release + demo skills)
- `evolve` skill — iterative product-evolution brainstorm (product essence, idea ledger, PRD generation)

### Fixed
- **Security:** Escape check `id` and `output` before rendering the HTML dashboard, preventing HTML/attribute injection from untrusted check ids or unmasked check output (`maskOutput: false`)

### Note
- Remove provenance flag and public access level from npm publish command.

## [2.1.0] 2026-02-10

### Added
- Node.js 24 support
- Node.js 22 support

### Changed
- Switch to pnpm

## [2.0.3] 2025-03-13

### Changed
- Refactor HTML serialization
- Upgrade dev dependencies

## [2.0.2] 2024-10-15

### Added

- Latency status
- Latency to the HTML view
- Logo to readme

### Changed

- Upgraded dev dep express to 4.21.1

## [2.0.1] 2024-05-31

### Added

- Reg. exp. support for custom Express.js path

## [2.0.0] 2024-05-21

### Added
- Custom path for Express.js

### Removed
- Drop Node.js 16 support

## [2.0.0-rc.4] 2024-05-05

### Note
- This release was made by mistake due to a configuration error with the publishing mechanism. No changes or new features are included in this version.

## [2.0.0-rc.3] 2024-05-05

### Added
- Express.js middleware

## [2.0.0-rc.2] 2024-05-04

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