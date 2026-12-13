# node-healthz — product essence

The judging yardstick for `/evolve` runs. Keep it short — it is injected into
every ideator and judge prompt. Last refreshed: 2026-12-03.

## North star

The pleasant, zero-footprint health check for the 80% case: register a few
async checks, get a correct `/healthz`, and *see* the result — in JSON for
machines and in a browser-readable dashboard for humans. The market splits
into heavyweight K8s-lifecycle tools (terminus, lightship) and abandoned
zero-dep one-liners; node-healthz owns the maintained, TypeScript-first,
zero-dependency middle that nobody else occupies.

## Value hierarchy

When values clash, the higher one wins:

1. **DX & presentation** — the primary competitive axis. Onboarding in two
   minutes, beautiful types, glanceable output. Ideas win here.
2. **Zero-deps minimalism** — strong default, not dogma. An idea may propose
   a runtime dependency only with an explicit, strong defense; the final call
   is always the maintainer's, never the panel's.
3. **Ackee-first** — tie-breaker: between two otherwise equal ideas, the one
   more useful to Ackee's stack wins.
4. **Competition as radar** — terminus/lightship & co. are watched for
   inspiration and market gaps, not for feature parity. A competitor having a
   feature is never by itself a reason to add it.

## Product snapshot

- **Core** (`src/healthz.ts`): `check(option)` runs checks in parallel →
  `Result` with per-check `Ok/Error/Timeout` status, wall-clock latency +
  latency tiers (`Low/Medium/High`, configurable thresholds), `required`
  semantics (only required failures flip overall status), output masking
  **on by default** (exported `MASKED` placeholder), global timeout plus
  optional per-check `timeout`. Check `fn` may be sync or async; only a throw
  or rejection fails a check. Optional identity fields `appName` (default
  `'app'`), `envName`, `buildVer`; the library's own version is stamped at
  build time. Named public types (`Check`, `ExpressOption`, `HandlerOption`,
  `JsonResult`, `HealthJsonResult`) with JSDoc.
- **HTTP helpers** (`src/http.ts`): `json` / `html` / `status` / `healthJson`
  serializers and one shared `negotiate()` (health+json, then html, then
  JSON). JSON carries `version`, `appName`, optional `envName`/`buildVer`;
  unmasked output is made JSON-safe (`src/output.ts`: Errors as
  `{ name, message, code?, cause?, errors? }`, cycles, bigints, 1000-char and
  5-level caps). Unhealthy → HTTP 500.
- **Express middleware** (`src/express.ts`): framework-agnostic via
  structural `Request`/`Response` types, path matching (string/RegExp),
  `transformResult` hook.
- **Fetch API** (`src/fetch.ts`): `response(result, request?)` and
  `handler(option)` for Hono, Bun, Deno and Next.js route handlers.
- **HTML dashboard**: self-contained (single inline `<style>`, inline SVG, no
  JS, no network), every dynamic value escaped. Design "Ackee clean D": a
  quiet page with a 3D state icon, headline and "P of N checks passing"
  summary, no color-only signals, automatic dark mode
  (`.claude/specs/clean-dashboard.spec.md`).
- **Differentiators today**: HTML dashboard (category-unique), latency tiers,
  masking by default, required/optional checks, service identity, Express and
  Fetch API out of the box, `application/health+json`, zero deps + TS-first +
  actively maintained.
- **Unreleased** (as of 2026-12-03): everything above since 2.1.0, waiting for
  the next minor release.
- **Known warts** (standing brainstorm fodder):
  - `latencyLevents` typo in the public `Option` type
  - Middleware has no per-request config; the demo rebuilds the middleware on
    every request to make `?timeout=` work
  - JSON `t` field uses `toLocaleString()` → locale-dependent payloads
  - Numeric enums in the public API; single endpoint (no liveness/readiness
    split, no startup probe story)
  - Downloads are far below the category leaders, so discoverability is a
    real gap
  - No cap on array length or key count in unmasked output

## Dimensions

| key            | brief                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `core`         | Core API: `check()`, config shape, statuses, timeouts, latency semantics, result model                                        |
| `integrations` | Frameworks beyond Express (Fastify/Koa/Hono/native `http`), K8s probe ergonomics, runtime support                             |
| `outputs`      | JSON & HTML today; other formats (Prometheus/OpenMetrics, plain text), content negotiation, dashboard evolution               |
| `dx`           | Types, docs, README, examples, error messages, time-to-first-healthz for a new user                                           |
| `repo`         | CI, tests, tooling, npm presentation (keywords, description, badges), community files, contributor experience                 |
| `market`       | Competitive landscape, positioning, discoverability, gaps to exploit — **requires web research for current state**            |

## Competitive landscape (condensed, June 2026)

- **@nestjs/terminus** (~2.3M/wk, active) — Nest-only, ready-made indicators.
- **@godaddy/terminus** (~285k/wk, stale since 2023) — graceful shutdown +
  K8s probes, 1 dep.
- **lightship** (~100k/wk, active) — dedicated K8s probe service, 4 deps
  (incl. fastify).
- **@cloudnative/health**, **express-healthcheck** — the only other zero-dep
  options; both abandoned, untyped.
- **node-healthz** (~440/wk) — alone in the *maintained + TS-first +
  zero-deps* quadrant; only library with HTML output, latency tiers,
  per-check masking.

**Market gaps nobody serves**: human-facing output (HTML dashboards), rich
per-check telemetry without a metrics stack, secret-safe payloads by default,
low-ceremony DX for the 80% case.

**Table-stakes**: custom async checks, aggregate status, correct HTTP codes,
JSON, liveness/readiness story, framework-agnostic core, TS types, active
maintenance. **Deliberately not core** (radar only): graceful shutdown
orchestration, startup-probe state machines, full Prometheus stacks.

## Maintenance

Refresh the Product snapshot after substantial product changes and the
Competitive landscape when the `market` dimension's research contradicts it.
Value hierarchy changes only on explicit maintainer decision — record the
date and reason here when that happens.
