<div align="center">
  <img src="./asset/logo.png" height="100">
</div>

# node-healthz

The maintained, zero-dependency, TypeScript-first health check for Node.js, with a browser dashboard built in.

One endpoint returns JSON to your probes and monitors, and a human-friendly dashboard to your browser. The dashboard is self-contained (inline CSS and SVG, no JS, no CDN), so it renders offline, on an air-gapped box, and under a `default-src 'self'` CSP, and it follows the viewer's light or dark preference. Failure reasons show inline on each check row, with the full unmasked output in a hover tip. It also tells degraded (healthy, but with a failing optional check) apart from all-green, while the JSON output and status code stay the same (healthy/200). Express, Hono, Bun, Deno and Next.js are supported out of the box.

![node-healthz HTML dashboard](./asset/dashboard.png "node-healthz HTML dashboard")

## Quickstart

```sh
npm install node-healthz
```

```ts
import express from 'express'
import * as healthz from 'node-healthz'

const app = express()

// Returns an Express-style handler; serves /healthz by default.
app.use(
  healthz.express({
    checks: [
      { id: 'PostgreSQL', required: true, fn: () => pool.query('SELECT 1') },
      // not required: failure won't flip the report to NOT_OK
      { id: 'Redis', fn: () => redis.ping() },
    ],
  }),
)

app.listen(3000)
```

```sh
# JSON for machines (probes, monitors): the default response
$ curl -si http://localhost:3000/healthz
HTTP/1.1 200 OK
{
  "status": "OK",
  "version": "2.1.0",
  "appName": "app",
  "checks": [
    { "id": "PostgreSQL", "status": "OK", "required": true,  "t": "1,003ms", "output": "<masked>" },
    { "id": "Redis",      "status": "OK", "required": false, "t": "11ms",    "output": "<masked>" }
  ]
}

# Same URL with `Accept: text/html` → the HTML dashboard
$ open http://localhost:3000/healthz
```

`version` is node-healthz's own library version (stamped automatically); `appName` defaults to `"app"`. See [Service identity](#service-identity) to name the service, environment, and build.

A failing **required** check turns the report `NOT_OK` with HTTP 500; failing optional checks keep it `OK` / 200. Check output is **masked by default** so secrets in connection errors never leak through the health endpoint.

## Service identity

When the same `/healthz` shape is served by many services, environments, and deploys, tell them apart with three optional flat fields:

```ts
app.use(
  healthz.express({
    appName: 'checkout-api', // optional, defaults to "app"
    envName: process.env.NODE_ENV, // optional, omitted when unset
    buildVer: process.env.GIT_SHA, // optional: a version, tag, or SHA; omitted when unset
    checks: [{ id: 'PostgreSQL', required: true, fn: () => pool.query('SELECT 1') }],
  }),
)
```

They surface in both outputs. In JSON, `appName` is always present and `envName`/`buildVer` appear only when set:

```jsonc
{
  "status": "OK",
  "version": "2.1.0",        // node-healthz's own version, automatic
  "appName": "checkout-api",
  "envName": "production",
  "buildVer": "8f3c1a2",
  "checks": [ /* ... */ ]
}
```

In the dashboard, the identity appears in the page title and a one-line footer: `checkout-api · production · build 8f3c1a2 · node-healthz 2.1.0`. There is no application-version field. The only version shown is node-healthz's own, as a provenance stamp. All identity values are HTML-escaped.

## Why node-healthz

|                       | node-healthz | [@nestjs/terminus] | [@godaddy/terminus] | [lightship] |
| --------------------- | ------------ | ------------------ | ------------------- | ----------- |
| Runtime dependencies  | **0**        | 2 (+ 17 peer)      | 1                   | 4           |
| Last release          | 2026         | 2026               | 2023                | 2026        |
| TypeScript-first      | ✅           | ✅                 | typings only        | ✅          |
| HTML dashboard        | ✅           | ❌                 | ❌                  | ❌          |
| Latency tiers         | ✅           | ❌                 | ❌                  | ❌          |
| Masking by default    | ✅           | ❌                 | ❌                  | ❌          |
| Framework integration | Express, Fetch API (Hono, Bun, Deno, Next.js), or none | NestJS only | bare `http.Server` | own HTTP server |

[@nestjs/terminus]: https://www.npmjs.com/package/@nestjs/terminus
[@godaddy/terminus]: https://www.npmjs.com/package/@godaddy/terminus
[lightship]: https://www.npmjs.com/package/lightship

_Verified against the npm registry, June 2026._

## Recipes

### Kubernetes readiness probe on its own path

```ts
app.use(
  healthz.express({
    path: '/readyz',
    checks: [{ id: 'db', required: true, fn: pingDb }],
  }),
)
```

### Custom latency tiers + unmasked output

```ts
app.use(
  healthz.express({
    checks: [
      {
        id: 'Stripe',
        fn: checkStripe,
        maskOutput: false, // default is true (masking-by-default)
        latencyLevents: [50, 250], // default [100, 500] (note: key is misspelled in the public API)
      },
    ],
  }),
)
```

Unmasked output is made JSON-safe before it is sent. A thrown Error becomes `{ name, message, code?, cause?, errors? }`: `code` only when it is a string, `cause` and the `errors` of an `AggregateError` formatted the same way. Stacks and other Error fields are never included; read them from `rawOutput` in `transformResult` if you need them. Cycles become `"[Circular]"`, bigints become strings, strings longer than 1000 characters are cut, and nesting deeper than 5 levels is replaced with `"[Object]"`. The dashboard shows the error as `Name [code]: message`, with the rest in the hover tip.

```json
{ "id": "postgres", "status": "ERROR", "required": true, "t": "12ms",
  "output": { "name": "Error", "message": "connect ECONNREFUSED 10.0.0.12:5432", "code": "ECONNREFUSED" } }
```

### Sync checks

```ts
healthz.express({
  checks: [
    { id: 'Queue', fn: () => queue.length }, // the returned value is the output
    {
      id: 'Flags',
      fn: () => {
        if (!flags.loaded) throw new Error('flags not loaded')
      },
    },
  ],
})
```

`fn` may be sync or async. Only a throw or a rejection marks a check `ERROR`; any returned value, `false` included, is `OK`. A timeout cannot interrupt synchronous work that blocks the event loop, so keep sync checks to cheap in-memory reads.

### Fetch API: Hono, Bun, Deno, Next.js

`handler(option)` takes the same options as `express()` except `path`, and returns `(request: Request) => Promise<Response>`. It answers every request it gets, so route it with your framework.

```ts
// Hono
const health = healthz.handler({ checks })
app.get('/healthz', (c) => health(c.req.raw))

// Bun.serve (Deno.serve is the same)
Bun.serve({
  fetch: (request) =>
    new URL(request.url).pathname === '/healthz'
      ? health(request)
      : new Response('Not found', { status: 404 }),
})

// Next.js, app/healthz/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const GET = healthz.handler({ checks })
```

The low-level form is `response(result, request?)`, which returns a `Response` for a result you produced with `check()`. Negotiation is the same as in the Express middleware: HTML when `Accept` contains `html`, JSON otherwise or without a request. The return type is the global `Response`, which comes from `@types/node`, the DOM lib, or your runtime's types.

### `application/health+json`

Ask for `Accept: application/health+json` and the endpoint answers in the shape of the IETF draft "Health Check Response Format for HTTP APIs" (draft-inadarei), which some gateways and monitoring agents read. The draft is expired and the media type is unregistered; node-healthz supports the shape for interoperability. The default JSON is unchanged.

```sh
$ curl -s -H 'Accept: application/health+json' http://localhost:3000/healthz
{
  "status": "pass",
  "checks": {
    "PostgreSQL:responseTime": [
      { "componentType": "component", "observedValue": 12, "observedUnit": "ms",
        "status": "pass", "time": "2026-12-03T10:00:00.000Z" }
    ]
  }
}
```

The top-level status mirrors the report (`pass`/`fail`, no `warn`). A failed check carries `output` only when its output is not masked. Keys are `<id>:responseTime`, so avoid `:` in check ids when using this format. Outside the middleware, `healthJson(result)` returns the same body.

### Framework-agnostic core (no Express): you own the transport

```ts
import { createServer } from 'node:http'
import * as healthz from 'node-healthz'

createServer(async (req, res) => {
  const result = await healthz.check({ checks })
  res.statusCode = healthz.status(result) // 200 healthy / 500 not-ok
  res.end(JSON.stringify(healthz.json(result))) // or healthz.html(result)
}).listen(3000)
```

### Timeouts: global and per check

```ts
// Global timeout for every check (default 5000 ms) …
app.use(healthz.express({ timeout: 2000, checks }))

// … or per check, overriding the global
const result = await healthz.check({
  timeout: 1000,
  checks: [
    { id: 'db', required: true, fn: pingDb }, // 1s (global)
    { id: 'flakyVendor', fn: checkVendor, timeout: 8000 }, // 8s (own)
  ],
})
```

Precedence per check: `check.timeout` → top-level `timeout` → `5000`. A check that loses the race reports `TIMEOUT`. Timeouts apply to async work only.

## TypeScript

Besides `Option`, `Result` and `CheckResult`, the package exports `Check` (one entry of `checks`), `ExpressOption`, `HandlerOption`, `JsonResult` (the `json()` body, with literal `status` unions), `HealthJsonResult`, `LatencyStatus` and `MASKED`.

```ts
import * as healthz from 'node-healthz'
import type { Check, ExpressOption } from 'node-healthz'

export const db: Check = { id: 'postgres', required: true, fn: () => pool.query('select 1') }

const option: ExpressOption = {
  path: '/readyz',
  checks: [db],
  transformResult: (result) => ({
    ...result,
    checks: result.checks.map((x) =>
      x.latencyStatus === healthz.LatencyStatus.High && !x.required ? { ...x, output: healthz.MASKED } : x,
    ),
  }),
}
```

## Guides

- [How to use as ExpressJS middleware](./demo/express-mw.ts)
- [How to use Core with ExpressJS](./demo/express.ts)
- [How to use the Fetch API handler](./demo/fetch.ts)
