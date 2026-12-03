import test, { describe } from 'node:test'
import { healthJson, htmlResult, jsonResult, resultStatusCode } from './http'
import {
  CheckResult,
  CheckStatus,
  LatencyStatus,
  MASKED,
  Result,
  Status,
} from './healthz'
import { libVersion } from './version'
import { deepEqual, equal, ok } from 'node:assert'

const okCheck = {
  id: 'a',
  latency: 100,
  output: 'o',
  rawOutput: 'ro',
  required: true,
  status: CheckStatus.Ok,
  latencyStatus: LatencyStatus.Medium,
}

describe('http', () => {
  test('status code 200 if Ok, 500 otherwise', () => {
    equal(
      resultStatusCode({
        checks: [],
        status: Status.Healthy,
        appName: 'app',
      }),
      200,
    )
    equal(
      resultStatusCode({
        checks: [],
        status: Status.Unhealthy,
        appName: 'app',
      }),
      500,
    )
  })
  test('json', () => {
    deepEqual(
      jsonResult({
        checks: [okCheck],
        status: Status.Healthy,
        appName: 'app',
      }),
      {
        status: 'OK',
        version: libVersion,
        appName: 'app',
        checks: [
          {
            id: 'a',
            status: 'OK',
            t: '100ms',
            output: 'o',
            required: true,
          },
        ],
      },
    )
  })
  test('json carries the automatic library version and default appName', () => {
    const json = jsonResult({
      checks: [],
      status: Status.Healthy,
      appName: 'app',
    })
    equal(json.appName, 'app')
    equal(json.version, libVersion)
    ok(typeof json.version === 'string' && json.version.length > 0)
    equal('envName' in json, false)
    equal('buildVer' in json, false)
  })
  test('json surfaces the full identity when provided', () => {
    const json = jsonResult({
      checks: [],
      status: Status.Healthy,
      appName: 'checkout-api',
      envName: 'production',
      buildVer: '8f3c1a2',
    })
    deepEqual(
      {
        appName: json.appName,
        envName: (json as any).envName,
        buildVer: (json as any).buildVer,
        version: json.version,
      },
      {
        appName: 'checkout-api',
        envName: 'production',
        buildVer: '8f3c1a2',
        version: libVersion,
      },
    )
  })
  test('json omits buildVer while keeping a set envName', () => {
    const json = jsonResult({
      checks: [],
      status: Status.Healthy,
      appName: 'checkout-api',
      envName: 'production',
    })
    equal((json as any).envName, 'production')
    equal('buildVer' in json, false)
  })
  test('html', () => {
    const html = htmlResult({
      checks: [okCheck],
      status: Status.Healthy,
      appName: 'app',
    })
    equal(html.includes('<h1>All systems go</h1>'), true)
    equal(html.includes('<span class="name">a</span>'), true)
  })

  const withOutput = (output: unknown, status = CheckStatus.Error): Result => ({
    status: Status.Healthy,
    appName: 'app',
    checks: [{ ...okCheck, status, output }],
  })
  test('json formats unmasked Errors', () => {
    deepEqual(jsonResult(withOutput(new Error('boom'))).checks[0].output, {
      name: 'Error',
      message: 'boom',
    })
  })
  test('json never throws on cycles or bigints', () => {
    const cyclic: Record<string, unknown> = { n: 1n }
    cyclic.self = cyclic
    ok(JSON.stringify(jsonResult(withOutput(cyclic))))
  })
  test('json keeps MASKED and never carries rawOutput', () => {
    const check = jsonResult(withOutput(MASKED)).checks[0]
    equal(check.output, MASKED)
    equal('rawOutput' in check, false)
  })

  const rfcCheck = (partial: Partial<CheckResult>): Result => ({
    status: Status.Healthy,
    appName: 'app',
    checks: [{ ...okCheck, latency: 12, ...partial }],
  })
  test('healthJson maps a passing check', () => {
    const body = healthJson(rfcCheck({}))
    equal(body.status, 'pass')
    const { time, ...rest } = body.checks['a:responseTime'][0]
    deepEqual(rest, {
      componentType: 'component',
      observedValue: 12,
      observedUnit: 'ms',
      status: 'pass',
    })
    equal(Number.isNaN(Date.parse(time)), false)
  })
  test('healthJson carries readable output of an unmasked failure', () => {
    const body = healthJson(
      rfcCheck({ status: CheckStatus.Error, output: new Error('boom') }),
    )
    equal(body.checks['a:responseTime'][0].status, 'fail')
    equal(body.checks['a:responseTime'][0].output, 'Error: boom')
  })
  test('healthJson never leaks the mask', () => {
    const body = healthJson(
      rfcCheck({ status: CheckStatus.Error, output: MASKED }),
    )
    equal('output' in body.checks['a:responseTime'][0], false)
    equal(JSON.stringify(body).includes(MASKED), false)
  })
  test('healthJson timeout fails without output', () => {
    const check = healthJson(rfcCheck({ status: CheckStatus.Timeout })).checks[
      'a:responseTime'
    ][0]
    equal(check.status, 'fail')
    equal('output' in check, false)
  })
  test('healthJson mirrors the overall status', () => {
    equal(
      healthJson({ ...rfcCheck({}), status: Status.Unhealthy }).status,
      'fail',
    )
    equal(
      healthJson(rfcCheck({ status: CheckStatus.Error, required: false }))
        .status,
      'pass',
    )
  })
  test('healthJson keys by id, colons included', () => {
    ok(healthJson(rfcCheck({ id: 'a:b' })).checks['a:b:responseTime'])
  })
})
