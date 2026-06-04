# node-healthz — product essence

The judging yardstick for `/evolve` runs. Keep it short — it is injected into
every ideator and judge prompt. Last refreshed: 2026-06-04.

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
  **on by default** (secret-safe), global timeout.
- **HTTP helpers** (`src/http.ts`): `json` / `html` / `status` serializers.
- **Express middleware** (`src/express.ts`): framework-agnostic via
  structural `Request`/`Response` types, path matching (string/RegExp),
  `transformResult` hook, content negotiation (Accept: html → dashboard).
- **Differentiators today**: HTML dashboard (category-unique), latency tiers,
  masking by default, required/optional checks, zero deps + TS-first +
  actively maintained.
- **Known warts** (standing brainstorm fodder):
  - `latencyLevents` typo in the public `Option` type
  - JSDoc claims default timeout `10_000`, code uses `5_000`
  - Middleware has no per-request config; the demo rebuilds the middleware on
    every request to make `?timeout=` work
  - JSON `t` field uses `toLocaleString()` → locale-dependent payloads
  - Numeric enums in the public API; single endpoint (no liveness/readiness
    split, no startup probe story)
  - README description is generic boilerplate; ~440 weekly downloads vs
    category leaders' 100k–2.3M — discoverability is a real gap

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
