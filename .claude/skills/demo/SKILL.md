---
name: demo
description: Run the Express demo and hit /healthz to verify changes end-to-end (JSON and HTML output). Use when the user wants to see the library working or manually verify a change.
---

# Demo run

Demos import from `dist/`, so always build first.

1. `pnpm build`
2. Start the middleware demo in the background: `PORT=46461 pnpm exec ts-node demo/express-mw.ts` (don't use `npx` — `devEngines.packageManager: pnpm` makes npm-based runners fail with `EBADDEVENGINES`)
3. JSON: `curl -s http://localhost:46461/healthz` — expect `status: "OK"`, required `PostgreSQL` check at ~1,000ms, optional `Redis` at ~10ms.
4. HTML: `curl -s -H 'Accept: text/html' http://localhost:46461/healthz` — expect the self-contained status page (inline CSS, no JS, no CDN links): gradient hero, stats panel, Porcelain check rows.
5. Timeout behavior: `curl -s 'http://localhost:46461/healthz?timeout=5'` — required check times out → HTTP 500, `status: "NOT_OK"`.
6. Kill the demo process when done.

For core-only changes (no middleware), `demo/express.ts` exercises `check()` + `status`/`json`/`html` helpers directly.
