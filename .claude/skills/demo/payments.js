// Fake third-party API. GET /health answers with the current status;
// GET /__status?code=503 changes it.
const http = require('node:http')

let code = 200
http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    if (url.pathname === '/__status') code = Number(url.searchParams.get('code') ?? 200)
    res.writeHead(code, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ status: code < 400 ? 'ok' : 'unavailable' }))
  })
  .listen(8080)
