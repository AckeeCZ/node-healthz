import test, { describe } from 'node:test'
import express from 'express'
import { middleware } from './express'
import { deepEqual, equal, ok } from 'node:assert'
import { Result } from './healthz'
import { AddressInfo } from 'node:net'

describe('Express integration', () => {
  test('Middleware', async () => {
    const app = express()
    app.use(
      middleware({
        checks: [
          {
            id: 'a',
            fn: async () => 1,
          },
        ],
      }),
    )
    const started = app.listen(0)
    const response = await fetch(
      `http://localhost:${(started.address() as AddressInfo).port}/healthz`,
    )
    equal(response.status, 200)
    started.close()
    const body: Result = await response.json()
    equal(body.status, 'OK')
  })
  test('`path` mounts healthz on a custom route', async () => {
    const app = express()
    app.use(
      middleware({
        path: '/status',
        checks: [
          {
            id: 'a',
            fn: async () => 1,
          },
        ],
      }),
    )
    const started = app.listen(0)
    const response = await fetch(
      `http://localhost:${(started.address() as AddressInfo).port}/status`,
    )
    equal(response.status, 200)
    started.close()
    const body: Result = await response.json()
    equal(body.status, 'OK')
  })
  test('`path` can be regex', async () => {
    const app = express()
    app.use(
      middleware({
        path: /hlz.*/,
        checks: [
          {
            id: 'a',
            fn: async () => 1,
          },
        ],
      }),
    )
    const started = app.listen(0)
    const response = await fetch(
      `http://localhost:${(started.address() as AddressInfo).port}/hlz123`,
    )
    equal(response.status, 200)
    started.close()
    const body: Result = await response.json()
    equal(body.status, 'OK')
  })

  const serve = async (
    option: Parameters<typeof middleware>[0],
    accept = 'application/json',
  ) => {
    const started = express().use(middleware(option)).listen(0)
    try {
      const response = await fetch(
        `http://localhost:${(started.address() as AddressInfo).port}/healthz`,
        { headers: { accept } },
      )
      return { response, body: await response.text() }
    } finally {
      started.close()
    }
  }
  const throwing = () => {
    throw new Error('boom')
  }
  test('A required sync throw answers with the health report', async () => {
    const { response, body } = await serve({
      checks: [{ id: 'a', required: true, fn: throwing }],
    })
    equal(response.status, 500)
    const json = JSON.parse(body)
    equal(json.status, 'NOT_OK')
    equal(json.checks[0].status, 'ERROR')
  })
  test('An optional sync throw stays 200', async () => {
    const { response, body } = await serve({
      checks: [{ id: 'a', fn: throwing }],
    })
    equal(response.status, 200)
    equal(JSON.parse(body).status, 'OK')
  })
  test('Cyclic and Error outputs serialize', async () => {
    const { response, body } = await serve({
      checks: [
        {
          id: 'cyclic',
          maskOutput: false,
          fn: async () => {
            const a: Record<string, unknown> = {}
            a.self = a
            return a
          },
        },
        {
          id: 'error',
          maskOutput: false,
          fn: () =>
            Promise.reject(new Error('boom', { cause: new Error('inner') })),
        },
      ],
    })
    equal(response.status, 200)
    const json = JSON.parse(body)
    equal(json.checks[0].output.self, '[Circular]')
    deepEqual(json.checks[1].output, {
      name: 'Error',
      message: 'boom',
      cause: { name: 'Error', message: 'inner' },
    })
  })
  test('health+json wins over html', async () => {
    const option = { checks: [{ id: 'a', fn: () => 1 }] }
    for (const accept of [
      'application/health+json',
      'text/html, application/health+json',
    ]) {
      const { response, body } = await serve(option, accept)
      equal(response.status, 200)
      ok(
        response.headers
          .get('content-type')
          ?.includes('application/health+json'),
      )
      const json = JSON.parse(body)
      equal(json.status, 'pass')
      ok(json.checks['a:responseTime'])
    }
    const { body } = await serve(option)
    equal(JSON.parse(body).status, 'OK')
  })
  test('Browsers get the dashboard', async () => {
    const { response, body } = await serve({ checks: [] }, 'text/html')
    equal(response.headers.get('content-type'), 'text/html; charset=utf-8')
    ok(body.includes('<h1>All systems go</h1>'))
  })
})
