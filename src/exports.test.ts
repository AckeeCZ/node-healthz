import test, { describe } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert'
import * as healthz from './index'
import type {
  Check,
  ExpressOption,
  HandlerOption,
  HealthJsonResult,
  JsonResult,
  Option,
} from './index'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false
const expectType = <T extends true>() => {}

describe('public exports', () => {
  test('Runtime values', () => {
    deepEqual(Object.keys(healthz).sort(), [
      'CheckStatus',
      'LatencyStatus',
      'MASKED',
      'Status',
      'check',
      'express',
      'handler',
      'healthJson',
      'html',
      'json',
      'response',
      'status',
    ])
    equal(healthz.MASKED, '<masked>')
    deepEqual(
      [
        healthz.LatencyStatus.Low,
        healthz.LatencyStatus.Medium,
        healthz.LatencyStatus.High,
      ],
      [0, 1, 2],
    )
  })
  test('Named types match the shapes in use', async () => {
    expectType<Equal<Check, NonNullable<Option['checks']>[number]>>()
    expectType<
      Equal<ExpressOption, NonNullable<Parameters<typeof healthz.express>[0]>>
    >()
    expectType<
      Equal<HandlerOption, NonNullable<Parameters<typeof healthz.handler>[0]>>
    >()
    expectType<Equal<JsonResult, ReturnType<typeof healthz.json>>>()
    expectType<Equal<HealthJsonResult, ReturnType<typeof healthz.healthJson>>>()

    const check: Check = { id: 'a', fn: () => 'ok' }
    const option: ExpressOption = {
      path: '/readyz',
      checks: [check],
      transformResult: (x) => x,
    }
    ok(option)
    const body: JsonResult = healthz.json(
      await healthz.check({ checks: [check] }),
    )
    equal(body.checks[0].output, healthz.MASKED)

    // @ts-expect-error status is a literal union
    const bad: JsonResult['status'] = 'FAIL'
    ok(bad)
  })
})
