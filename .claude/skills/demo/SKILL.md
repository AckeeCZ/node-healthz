---
name: demo
description: Run the Express demo and hit /healthz to verify changes end-to-end (JSON and HTML output), or show the dashboard live while Postgres or Redis gets slow, freezes or goes down, on the user's own app or a bundled sample app. Use when the user wants to see the library working, manually verify a change, or watch healthz during a database outage.
---

# Demo run

Demos import from `dist/`, so run `pnpm build` first. Use `pnpm exec`, not `npx`: `devEngines` makes npm-based runners fail with `EBADDEVENGINES`.

Start `PORT=46461 pnpm exec ts-node demo/express-mw.ts` in the background and expect:

- `curl -s localhost:46461/healthz`: `status: "OK"`, required `PostgreSQL` at ~1,000ms, optional `Redis` at ~10ms.
- `-H 'Accept: text/html'`: the dashboard, one inline `<style>`, inline SVG, no JS, no external URLs.
- `-H 'Accept: application/health+json'`: `status: "pass"` and `<id>:responseTime` keys.
- `'localhost:46461/healthz?timeout=5'`: HTTP 500, `status: "NOT_OK"`.

`demo/fetch.ts` on port 46462 covers the Fetch API path. `demo/express.ts` covers core-only changes. `demo/scenarios.ts` writes every dashboard state to `/tmp/claude-node-healthz/`; `8-readme.html` becomes `asset/dashboard.png` (headless Chrome, light theme, 2× scale, 560×360).

## Outage demo

The user watches the healthz page in a browser while you break dependencies on their command. `chaos.sh up` starts small alpine containers (about 60 MB in total) behind toxiproxy and prints their URLs: Postgres primary, a streaming replica, Redis, and a fake payments API whose status code can be switched. The ports (45432, 45433, 46379, 47080) stay away from the user's own containers, which you never touch.

App to run:

- **The user's app**: work in a detached worktree of the requested branch, never their checkout. Install the node-healthz version to show, or the local build via `pnpm pack --pack-destination <scratchpad>`; a pnpm `minimumReleaseAge` gate needs a local `minimumReleaseAgeExclude`, never committed. Point it at the URLs `chaos.sh up` prints; whatever it has no counterpart for stays out of the demo. Tell the user which checks are required and which masked, because that decides what they will see.
- **No app given**: copy `app/` to the scratchpad and `npm i`. Checks `db-primary` and `redis` are required, `db-replica` and `payments-api` optional, so a failing optional one gives "Running, with issues". All are masked; `UNMASK=payments-api` shows the error text, `OPTIONAL=<ids>` replaces the optional list.

Confirm `/healthz` returns `OK`, give the user the URL and the commands, and wait:

| Command | Result with default thresholds (`[100, 500]`, timeout 5000) |
|---|---|
| `chaos.sh slow db 300` | OK, "medium" |
| `chaos.sh slow db 1000` | OK, "high" |
| `chaos.sh freeze db` | "Timed out after 5,000 ms", HTTP 500 |
| `chaos.sh kill db` | "Failed" within ms |
| `chaos.sh kill redis` | timeout, since `ioredis` queues commands while reconnecting |
| `chaos.sh kill replica` | optional check "Failed", "Running, with issues", HTTP 200 |
| `chaos.sh fail api 503` | API answers 503, check "Failed"; `kill api` drops the connection instead |
| `chaos.sh fix` | "All systems go" |

The first request after adding latency includes reconnect handshakes, so repeat it before quoting the number. If healthz stops answering, check the app log: a `pg.Pool` without an `error` listener crashes on a dropped idle connection.

Restart the app with TaskStop on its background task, not `pkill`. To clean up, TaskStop the app, `chaos.sh down`, and remove the worktree or the scratchpad copy.
