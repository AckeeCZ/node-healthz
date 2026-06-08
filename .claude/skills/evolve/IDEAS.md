# Idea ledger

Cross-run memory of the `/evolve` skill. Every idea that ever reached the
judging panel gets a row — including rejected ones, so they are not
re-proposed without new context.

Statuses: `proposed` (survived, not yet triaged) · `accepted` (PRD exists or
pending) · `rejected` (with reason) · `implemented` (shipped).

| Date | Title | Dimension | Status | Reason / note |
| ---- | ----- | --------- | ------ | ------------- |
| 2026-06-04 | README that sells the differentiators (honest 2-min quickstart, dashboard GIF, comparison table, recipes) | repo | accepted | score 5; PRD: .claude/prds/readme-differentiators.prd.md |
| 2026-06-04 | Self-contained HTML dashboard (inline CSS, drop the CDN) | outputs | accepted | score 4.33; PRD: .claude/prds/self-contained-dashboard.prd.md |
| 2026-06-04 | Escape all output before rendering (kill HTML injection in the dashboard) | outputs | accepted | score 4.33; PRD: .claude/prds/escape-html-output.prd.md |
| 2026-06-04 | String-literal statuses replacing numeric enums | core | proposed | score 4; deferred by maintainer (breaking 3.0 change, revisit) |
| 2026-06-04 | Optional per-check timeout overriding the global | core | accepted | score 4; PRD: .claude/prds/per-check-timeout.prd.md |
| 2026-06-04 | Degraded status from optional-check failures | core | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | handler(): one framework-neutral request handler that every adapter wraps | integrations | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | Machine-safe JSON: structured timestamp + raw numeric latency | outputs | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | Output metadata envelope (status text, timestamp, version, uptime) | outputs | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | Fix the public-type DX bugs: latencyLevents typo, wrong @default, and string-enum statuses | dx | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | npm presentation overhaul aligned to search intent (description, keywords, badges) | repo | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | Package-quality smoke test: install the tarball, import it, run it | repo | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | Own the 'liveness/readiness without the K8s ceremony' narrative | market | proposed | score 4; bench — survived panel, not triaged |
| 2026-06-04 | AbortSignal threaded into every check fn | core | proposed | score 3.67; bench — survived panel, not triaged |
| 2026-06-04 | Per-request config without rebuilding the middleware | integrations | proposed | score 3.67; bench — survived panel, not triaged |
| 2026-06-04 | Built-in check helpers (tcp, httpGet, ping) to kill the async-boilerplate | dx | proposed | score 3.67; bench — survived panel, not triaged |
| 2026-06-04 | Format + typecheck gate in CI (and on master pushes) | repo | proposed | score 3.33; bench — survived panel, not triaged |
| 2026-06-04 | Per-check duration vs the shared t0 latency fix | core | proposed | score 3; bench — survived panel, not triaged |
| 2026-06-04 | Collapse the duplicated demos into one canonical example and link it from the README | dx | proposed | score 3; bench — survived panel, not triaged |
| 2026-06-04 | Targeted content seeding: one canonical 'how to' post + framework recipes | market | proposed | score 3; bench — survived panel, not triaged |
| 2026-06-04 | Native http + Hono adapters (`healthz.node`, `healthz.hono`) | integrations | rejected | panel: Two adapters bundled as one idea with diverging merit. Native http is thin sugar over already-exported json/html/status helpers (a snippet users can write today) and is better served by a generic framework-agnostic handl |
| 2026-06-04 | liveness/readiness/startup split from one config | integrations | rejected | panel: The gap is real (verified: single endpoint, no probe split) and the docs-first filter recipe via existing path/transformResult would fit DX + zero-deps cleanly. But as submitted the idea overreaches: the startup flag tha |
| 2026-06-04 | Fastify plugin via the official structural contract | integrations | rejected | panel: The lockout is real (verified: the Express adapter's structural Request/Response types don't match Fastify's request.headers/reply.send), but the "locked out" framing overstates it — the differentiating value (HTML dashb |
| 2026-06-04 | Documented runtime support matrix + smoke tests for Bun/Deno/Workers | integrations | rejected | panel: The pitch references a "hono adapter" and a "node adapter" that don't exist (only an Express-structural middleware does), and conflates source portability with the published artifact, which is built --platform=node and m |
| 2026-06-04 | Prometheus / OpenMetrics output via content negotiation | outputs | rejected | panel: The build is technically clean and zero-dep-safe, but on the DX/operate lens it misfires. Real Prometheus setups scrape a dedicated /metrics endpoint, not /healthz via Accept negotiation - no scraper sends Accept: text/p |
| 2026-06-04 | Plain-text output for curl/terminal probes | outputs | rejected | panel: The user problem is thin: curl, k8s exec probes, and busybox wget all key off the HTTP status code (already correct here), and any probe that "just greps the body" can grep the existing JSON just as well — the line-per-c |
| 2026-06-04 | Contributor on-ramp: CONTRIBUTING, issue/PR templates, dependabot, CODEOWNERS | repo | rejected | panel: Claims are accurate (no CONTRIBUTING/CODEOWNERS/templates/dependabot exist), but this is contributor-repo hygiene that touches zero adopters — and the lens is user-facing adoption/operation DX. The pitch concedes it's "f |
| 2026-06-04 | Bundle-size budget + zero-deps assertion in CI | repo | rejected | panel: Verified: genuinely zero runtime deps, a 4.8KB minified bundle, and no existing CI guard — so the claims hold. But on the user-impact/DX lens this barely moves the needle: the zero-deps CI assertion is internal maintaine |
| 2026-06-04 | Hero status banner: big verdict, headline numbers, color-flooded background | outputs | accepted | score 4 (visual-focus run); design: A3 Immersive (gradient hero + overlap stats panel), mockup .claude/mockups/dashboard-final.html; PRD: .claude/prds/hero-status-banner.prd.md |
| 2026-06-04 | Failure-state polish: tinted rows + visible masked-aware reason line instead of tooltip | dx | accepted | score 4 (visual-focus run); design: Porcelain rows (hairline separators, left accent, inline reason), mockup .claude/mockups/dashboard-final.html; PRD: .claude/prds/failure-state-polish.prd.md |
| 2026-06-04 | Beautiful terminal renderer: cli(result) ANSI table serializer | dx | proposed | score 3.33; deferred by maintainer (split panel: second surface for a mostly-solved problem) |
| 2026-06-04 | Auto-refreshing live dashboard with a heartbeat pulse | outputs | rejected | panel: inline `<script>` collides head-on with accepted self-contained-dashboard PRD (no-script, CSP-safe under default-src 'self'); silently degrades to meta-refresh flicker on exactly the hardened clusters; first client-side JS + new escaping surface |
| 2026-06-04 | Dark mode via prefers-color-scheme | outputs | rejected | panel: pure cosmetic polish, not standalone — fold the media query into the accepted self-contained-dashboard PRD's styling work instead |
| 2026-06-04 | Inline latency sparkbars per check | outputs | rejected | panel: load-bearing claim false — CheckResult drops latency thresholds at construction, so the serializer can't scale a bar against them without widening the public type; redundant with the tier-colored pill |
| 2026-06-04 | Sticky in-session history strip (uptime-style ticks) | outputs | rejected | panel: depends on non-existent live-refresh; session-only history resets exactly when an operator opens the tab during an incident; requires inline JS reversing the tested no-script invariant |
| 2026-06-04 | Theming hook: brand the dashboard via a render option | outputs | rejected | panel: cosmetic + opens a permanent untrusted-string XSS surface (logo/title injection) in a library selling secret-safe defaults; needs CSS-variable refactor first — defer into dashboard/dark-mode work |
| 2026-06-04 | One-command demo that boots, hits the endpoint, saves a screenshot/GIF | dx | rejected | panel: maintainer tooling, not user DX; asset already exists and is covered by the accepted README PRD; headless-browser + GIF pipeline is a standing liability for a rarely-changing asset |
