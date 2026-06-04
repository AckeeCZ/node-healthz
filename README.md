<div align="center">
  <img src="https://raw.githubusercontent.com/AckeeCZ/node-healthz/016721b2217d779ac04965192aaeb8644f1ea460/asset/logo.png" height="100">
</div>


# node-healthz



The "health-checkup" npm package simplifies the process of implementing health checks in Node.js applications, allowing you to ensure the reliability and availability of your system components effortlessly.

![HTML Preview](https://raw.githubusercontent.com/AckeeCZ/node-healthz/837e9351f326efeca2f46e64fc650899ad6befa8/html-preview.png "node-healthz HTML Preview")

The HTML dashboard is fully self-contained (inline CSS and SVG, no CDN) — it renders offline, air-gapped, and under `default-src 'self'` CSP.

```ts
import { check } from 'node-healthz'
check({
  checks: [
    {
      id: 'PostgreSQL',
      required: true,
      fn: async () => /* ... */,
    },
    {
      id: 'Redis',
      fn: async () => /* ... */,
    },
  ],
})
```
```
curl http://localhost:46461/healthz --verbose | jq
< HTTP/1.1 200 OK
{
  "status": "OK",
  "checks": [
    {
      "id": "PostgreSQL",
      "required": "true",
      "t": "1,003ms",
      "output": "<masked>"
    },
    {
      "id": "Redis",
      "required": "false",
      "t": "11ms",
      "output": "<masked>"
    }
  ]
}
```

### Timeouts

Every check races against a timeout and reports `TIMEOUT` when it loses. The
top-level `timeout` applies to all checks (default `5_000` ms); each check may
override it with its own `timeout` (raw millisecond value):

```ts
import { check } from 'node-healthz'

const result = await check({
  timeout: 1_000,
  checks: [
    { id: 'db', fn: () => pingDatabase(), required: true }, // 1s (global)
    { id: 'thirdPartyApi', fn: () => fetchFlakyVendor(), timeout: 8_000 }, // 8s
  ],
})
```

Precedence per check: `check.timeout` → top-level `timeout` → `5_000`.

### Guides

- [How to use as ExpressJS middleware](./demo/express-mw.ts)
- [How to use Core with ExpressJS](./demo/express.ts)