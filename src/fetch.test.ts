import test, { describe } from 'node:test'
import { deepEqual, equal, rejects } from 'node:assert'
import { AddressInfo } from 'node:net'
import express from 'express'
import { handler, response } from './fetch'
import { middleware } from './express'
import { htmlResult, jsonResult, negotiate } from './http'
import { CheckStatus, LatencyStatus, Result, Status } from './healthz'

const result = (status: Status, checkStatus = CheckStatus.Ok): Result => ({
  status,
  appName: 'app',
  checks: [
    {
      id: 'a',
      status: checkStatus,
      output: 'o',
      rawOutput: 'o',
      required: false,
      latency: 1,
      latencyStatus: LatencyStatus.Low,
    },
  ],
})
const healthy = result(Status.Healthy)
const unhealthy = result(Status.Unhealthy, CheckStatus.Error)
const accepting = (accept: string) =>
  new Request('http://x/healthz', { headers: { accept } })

const browser =
  'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'

describe('negotiate', () => {
  test('JSON unless html or health+json is asked for', () => {
    for (const accept of [undefined, null, '*/*', 'application/json'])
      equal(negotiate(accept), 'json')
    equal(negotiate(browser), 'html')
    equal(negotiate('text/html;q=0.1, application/json'), 'html')
    equal(negotiate('text/html, application/health+json'), 'health+json')
  })
})

describe('response', () => {
  test('Without a request it is JSON', async () => {
    const res = response(healthy)
    equal(res.status, 200)
    equal(res.headers.get('content-type'), 'application/json; charset=utf-8')
    deepEqual(await res.json(), jsonResult(healthy))
  })
  test('HTML for browsers', async () => {
    const res = response(healthy, accepting('text/html'))
    equal(res.headers.get('content-type'), 'text/html; charset=utf-8')
    equal(await res.text(), htmlResult(healthy))
  })
  test('health+json on request', async () => {
    const res = response(unhealthy, accepting('application/health+json'))
    equal(res.status, 500)
    equal(
      res.headers.get('content-type'),
      'application/health+json; charset=utf-8',
    )
    equal((await res.json()).status, 'fail')
  })
  test('Unhealthy is 500 in every format', () => {
    for (const accept of ['application/json', 'text/html'])
      equal(response(unhealthy, accepting(accept)).status, 500)
  })
  test('A failing optional check stays 200', () => {
    equal(response(result(Status.Healthy, CheckStatus.Error)).status, 200)
  })
  test('Any object with headers.get works', () => {
    const res = response(healthy, {
      headers: new Headers({ accept: 'text/html' }),
    })
    equal(res.headers.get('content-type'), 'text/html; charset=utf-8')
  })
})

describe('handler', () => {
  test('Runs the checks', async () => {
    const ok = handler({ checks: [{ id: 'a', required: true, fn: () => 1 }] })
    const res = await ok(accepting('application/json'))
    equal(res.status, 200)
    equal((await res.json()).status, 'OK')
    const bad = handler({
      checks: [{ id: 'a', required: true, fn: () => Promise.reject() }],
    })
    const failed = await bad(accepting('application/json'))
    equal(failed.status, 500)
    equal((await failed.json()).status, 'NOT_OK')
  })
  test('Applies transformResult', async () => {
    const res = await handler({
      transformResult: (x) => ({ ...x, appName: 'renamed' }),
    })(accepting('*/*'))
    equal((await res.json()).appName, 'renamed')
  })
  test('A throwing transformResult rejects', async () => {
    await rejects(
      handler({
        transformResult: () => {
          throw new Error('x')
        },
      })(accepting('*/*')),
    )
  })
  test('Same status and content type as the Express middleware', async () => {
    const option = {
      checks: [{ id: 'a', required: true, fn: () => Promise.reject() }],
    }
    const app = express().use(middleware(option))
    const server = app.listen(0)
    const url = `http://localhost:${(server.address() as AddressInfo).port}/healthz`
    try {
      for (const accept of [
        '*/*',
        'application/json',
        browser,
        'text/html;q=0.1, application/json',
        'application/health+json',
      ]) {
        const viaExpress = await fetch(url, { headers: { accept } })
        const viaFetch = await handler(option)(accepting(accept))
        equal(viaFetch.status, viaExpress.status, accept)
        equal(
          viaFetch.headers.get('content-type'),
          viaExpress.headers.get('content-type'),
          accept,
        )
      }
    } finally {
      server.close()
    }
  })
})
