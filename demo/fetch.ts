// To run demo: pnpm exec ts-node demo/fetch.ts
// node:http stands in for a Fetch runtime (Hono, Bun, Deno, Next.js).

import { createServer } from 'node:http'
import * as healthz from '../dist/index'

const health = healthz.handler({
  appName: 'fetch-demo',
  checks: [
    {
      id: 'PostgreSQL',
      required: true,
      fn: () => new Promise((resolve) => setTimeout(resolve, 30)),
    },
    { id: 'Queue', fn: () => 4 },
  ],
})

const running = createServer(async (req, res) => {
  const url = `http://${req.headers.host}${req.url}`
  if (new URL(url).pathname !== '/healthz') {
    res.writeHead(404).end()
    return
  }
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers))
    if (typeof value === 'string') headers.set(key, value)
  const response = await health(new Request(url, { headers }))
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(await response.text())
}).listen(process.env.PORT ?? 0)

running.on('listening', () => {
  const port = (running.address() as any).port
  console.log(`Fetch handler running on http://localhost:${port}/healthz`)
})
