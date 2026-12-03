---
name: demo
description: Run the Express demo and hit /healthz to verify changes end-to-end (JSON and HTML output). Use when the user wants to see the library working or manually verify a change.
---

# Demo run

Demos import from `dist/`, so always build first.

1. `pnpm build`
2. Start the middleware demo in the background: `PORT=46461 pnpm exec ts-node demo/express-mw.ts` (don't use `npx` — `devEngines.packageManager: pnpm` makes npm-based runners fail with `EBADDEVENGINES`)
3. JSON: `curl -s http://localhost:46461/healthz` — expect `status: "OK"`, required `PostgreSQL` check at ~1,000ms, optional `Redis` at ~10ms.
4. HTML: `curl -s -H 'Accept: text/html' http://localhost:46461/healthz` — expect the self-contained status page (one inline `<style>`, inline SVG, no JS, no external URLs): state icon with headline and summary, check rows, one-line footer.
5. RFC shape: `curl -s -H 'Accept: application/health+json' http://localhost:46461/healthz` — expect `status: "pass"` and `<id>:responseTime` keys.
6. Timeout behavior: `curl -s 'http://localhost:46461/healthz?timeout=5'` — required check times out → HTTP 500, `status: "NOT_OK"`.
7. Kill the demo process when done.

For the Fetch API path, run `PORT=46462 pnpm exec ts-node demo/fetch.ts` and repeat steps 3–5 against port 46462.

To eyeball every dashboard state, `pnpm exec ts-node demo/scenarios.ts` writes HTML files to `/tmp/claude-node-healthz/`; `8-readme.html` is the source of `asset/dashboard.png` (headless Chrome, light theme, 2× scale, 560×360 window).

For core-only changes (no middleware), `demo/express.ts` exercises `check()` + `status`/`json`/`html` helpers directly.
