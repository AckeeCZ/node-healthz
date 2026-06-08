<div align="center">
  <img src="./asset/logo.png" height="100">
</div>

# node-healthz

The maintained, zero-dependency, TypeScript-first health check for Node.js — with a browser dashboard built in.

The same endpoint serves JSON to your probes and monitors, and a human-friendly dashboard to your browser. The dashboard is fully self-contained (inline CSS, no JS, no CDN) — it renders offline, air-gapped, and under `default-src 'self'` CSP. Failure reasons render inline on each check row, with the full unmasked output in a hover bubble. The dashboard distinguishes degraded (healthy with failing optional checks) from all-green — the JSON output and status code stay unchanged (still healthy/200).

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
      {
        id: 'PostgreSQL',
        required: true,
        fn: async () => {
          await pool.query('SELECT 1')
        },
      },
      {
        id: 'Redis', // not required: failure won't flip the report to NOT_OK
        fn: async () => {
          await redis.ping()
        },
      },
    ],
  }),
)

app.listen(3000)
```

```sh
# JSON for machines (probes, monitors) — default response
$ curl -si http://localhost:3000/healthz
HTTP/1.1 200 OK
{
  "status": "OK",
  "checks": [
    { "id": "PostgreSQL", "status": "OK", "required": true,  "t": "1,003ms", "output": "<masked>" },
    { "id": "Redis",      "status": "OK", "required": false, "t": "11ms",    "output": "<masked>" }
  ]
}

# Same URL with `Accept: text/html` → the HTML dashboard
$ open http://localhost:3000/healthz
```

A failing **required** check turns the report `NOT_OK` with HTTP 500; failing optional checks keep it `OK` / 200. Check output is **masked by default** so secrets in connection errors never leak through the health endpoint.

## Why node-healthz

|                       | node-healthz | [@nestjs/terminus] | [@godaddy/terminus] | [lightship] |
| --------------------- | ------------ | ------------------ | ------------------- | ----------- |
| Runtime dependencies  | **0**        | 2 (+ 17 peer)      | 1                   | 4           |
| Last release          | 2026         | 2026               | 2023                | 2026        |
| TypeScript-first      | ✅           | ✅                 | typings only        | ✅          |
| HTML dashboard        | ✅           | ❌                 | ❌                  | ❌          |
| Latency tiers         | ✅           | ❌                 | ❌                  | ❌          |
| Masking by default    | ✅           | ❌                 | ❌                  | ❌          |
| Framework integration | any (or none) | NestJS only       | bare `http.Server`  | own HTTP server |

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

### Framework-agnostic core (no Express) — you own the transport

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

Precedence per check: `check.timeout` → top-level `timeout` → `5000`. A check that loses the race reports `TIMEOUT`.

## Guides

- [How to use as ExpressJS middleware](./demo/express-mw.ts)
- [How to use Core with ExpressJS](./demo/express.ts)
