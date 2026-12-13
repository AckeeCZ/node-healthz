---
name: demo
description: Use when the user wants to see node-healthz working, verify a change end-to-end, refresh the README screenshot, or watch the dashboard live while Postgres, a replica, Redis or an external API slows down, freezes or fails, on their own app or a bundled sample app.
---

# Demo run

`.claude/skills/demo/smoke.sh` builds, starts both demos and a consumer project that installs the packed tarball, and prints a PASS/FAIL table. Run it after any change to `src/`; a FAIL is a blocker. It cleans up after itself and refuses busy ports.

To look at output by hand, build first (demos import from `dist/`) and use `pnpm exec`, not `npx`: `devEngines` makes npm-based runners fail with `EBADDEVENGINES`.

- `PORT=46461 pnpm exec ts-node demo/express-mw.ts`: required `PostgreSQL` at ~1,000ms, optional `Redis`; `?timeout=5` makes it fail.
- `PORT=46462 pnpm exec ts-node demo/fetch.ts`: the Fetch API handler.
- `demo/express.ts`: core helpers without middleware.
- `pnpm exec ts-node demo/scenarios.ts` writes every dashboard state to `/tmp/claude-node-healthz/`.

`.claude/skills/demo/screenshot.sh` renders `8-readme.html` to `asset/dashboard.png` (light theme, 2×, 560×360). Look at the image before committing it.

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

Restart the app with TaskStop on its background task, not `pkill`. To clean up, TaskStop the app, `chaos.sh down`, and remove the worktree or the scratchpad copy. Done means `docker ps` shows no `healthz-outage-demo` container, `git worktree list` has no demo worktree, and nothing listens on the app port.
