import test, { describe } from 'node:test'
import {
  Status,
  createConfig,
  check,
  CheckStatus,
  LatencyStatus,
  MASKED,
} from './healthz'
import { deepEqual, equal } from 'node:assert'

describe('healthz', () => {
  test('Health check results are masked by default', async () => {
    const masked = await check({
      checks: [
        {
          id: 'check',
          fn: async () => 'result',
        },
      ],
    })
    equal(MASKED, '<masked>')
    equal(masked.checks[0].output, MASKED)
    equal(masked.checks[0].rawOutput, 'result')
    const unmasked = await check({
      checks: [
        {
          id: 'check',
          fn: async () => 'result',
          maskOutput: false,
        },
      ],
    })
    equal(unmasked.checks[0].output, 'result')
    equal(unmasked.checks[0].rawOutput, 'result')
  })
  test('Health checks timeout can be set; default is 5s', async () => {
    equal(createConfig().timeout, 5_000)
    equal(createConfig({ timeout: 1 }).timeout, 1)
  })
  test('Per-check timeout overrides the global, falls back to it, then to 5s', async () => {
    const config = createConfig({
      timeout: 1_000,
      checks: [
        { id: 'own', fn: async () => '', timeout: 8_000 },
        { id: 'inherited', fn: async () => '' },
      ],
    })
    equal(config.checks[0].timeout, 8_000)
    equal(config.checks[1].timeout, 1_000)
    equal(
      createConfig({ checks: [{ id: 'default', fn: async () => '' }] })
        .checks[0].timeout,
      5_000,
    )
  })
  test('Per-check timeout fires before the global', async () => {
    const result = await check({
      timeout: 1_000,
      checks: [
        { id: 'fast', fn: async () => 'ok' },
        {
          id: 'slow',
          fn: () => new Promise((resolve) => setTimeout(resolve, 50)),
          timeout: 10,
        },
      ],
    })
    equal(result.checks[0].status, CheckStatus.Ok)
    equal(result.checks[1].status, CheckStatus.Timeout)
    equal(result.checks[1].latency, 10)
  })
  test('Timers are cleared per check so the process can exit promptly', async () => {
    // If any per-check timer dangled, the 60s timeouts below would keep the
    // event loop alive and the test process would hang well past the suite.
    const result = await check({
      timeout: 60_000,
      checks: [
        { id: 'fast', fn: async () => 'ok' },
        { id: 'fast-override', fn: async () => 'ok', timeout: 60_000 },
      ],
    })
    equal(result.status, Status.Healthy)
  })
  test('Global timeout still applies to checks without their own', async () => {
    const result = await check({
      timeout: 10,
      checks: [
        {
          id: 'slow',
          fn: () => new Promise((resolve) => setTimeout(resolve, 50)),
        },
      ],
    })
    equal(result.checks[0].status, CheckStatus.Timeout)
  })
  test('Required check makes result Unhealthy on failure', async () => {
    const result = await check({
      checks: [
        {
          id: 'check',
          fn: async () => Promise.reject(new Error('check failed')),
          required: true,
        },
      ],
    })
    equal(result.status, Status.Unhealthy)
  })
  test('Failing a non-required check still results in Healthy', async () => {
    const result = await check({
      checks: [
        {
          id: 'check',
          fn: async () => Promise.reject(new Error('check failed')),
        },
      ],
    })
    equal(result.status, Status.Healthy)
  })
  test('Latency status thresholds can be set and are 100 and 500 by default', async () => {
    deepEqual(
      createConfig({ checks: [{ fn: async () => '', id: 'test' }] }).checks[0]
        .latencyLevels,
      [100, 500],
    )
    const result = await check({
      checks: [
        { id: 'low', fn: () => undefined, latencyLevents: [1_000, 5_000] },
        {
          id: 'medium',
          fn: () => new Promise((resolve) => setTimeout(resolve, 50)),
          latencyLevents: [20, 5_000],
        },
        {
          id: 'high',
          fn: () => new Promise((resolve) => setTimeout(resolve, 50)),
          latencyLevents: [10, 20],
        },
      ],
    })
    equal(result.checks[0].latencyStatus, LatencyStatus.Low)
    equal(result.checks[1].latencyStatus, LatencyStatus.Medium)
    equal(result.checks[2].latencyStatus, LatencyStatus.High)
  })

  test('A sync throw is a per-check Error', async () => {
    const error = new Error('boom')
    const result = await check({
      checks: [
        {
          id: 'a',
          maskOutput: false,
          fn: () => {
            throw error
          },
        },
        {
          id: 'b',
          fn: () => {
            throw 'boom'
          },
        },
      ],
    })
    equal(result.checks[0].status, CheckStatus.Error)
    equal(result.checks[0].rawOutput, error)
    equal(result.checks[1].status, CheckStatus.Error)
    equal(result.checks[1].rawOutput, 'boom')
  })
  test('Any returned value is Ok, sync or not', async () => {
    const result = await check({
      checks: [
        { id: 'a', fn: () => 42 },
        { id: 'b', fn: () => false },
        { id: 'c', fn: () => undefined },
      ],
    })
    deepEqual(
      result.checks.map((x) => [x.status, x.rawOutput]),
      [
        [CheckStatus.Ok, 42],
        [CheckStatus.Ok, false],
        [CheckStatus.Ok, undefined],
      ],
    )
  })
  test('Thenables are adopted', async () => {
    const result = await check({
      checks: [
        {
          id: 'a',
          fn: () => ({ then: (resolve: (v: string) => void) => resolve('v') }),
        },
        {
          id: 'b',
          fn: () => ({
            then: (_: unknown, reject: (e: string) => void) => reject('e'),
          }),
        },
      ],
    })
    equal(result.checks[0].status, CheckStatus.Ok)
    equal(result.checks[0].rawOutput, 'v')
    equal(result.checks[1].status, CheckStatus.Error)
    equal(result.checks[1].rawOutput, 'e')
  })
  test('A sync throw does not stop its neighbours', async () => {
    const result = await check({
      checks: [
        { id: 'a', fn: async () => 'first' },
        {
          id: 'b',
          fn: () => {
            throw new Error()
          },
        },
        { id: 'c', fn: async () => 'last' },
      ],
    })
    deepEqual(
      result.checks.map((x) => [
        x.id,
        x.status,
        x.rawOutput instanceof Error ? 'error' : x.rawOutput,
      ]),
      [
        ['a', CheckStatus.Ok, 'first'],
        ['b', CheckStatus.Error, 'error'],
        ['c', CheckStatus.Ok, 'last'],
      ],
    )
  })
  test('A sync throw fails the result only when required', async () => {
    const throwing = () => {
      throw new Error()
    }
    const required = await check({
      checks: [{ id: 'a', required: true, fn: throwing }],
    })
    equal(required.status, Status.Unhealthy)
    const optional = await check({ checks: [{ id: 'a', fn: throwing }] })
    equal(optional.status, Status.Healthy)
  })
  test('Timers are cleared after a sync throw', async () => {
    const result = await check({
      timeout: 60_000,
      checks: [
        {
          id: 'a',
          fn: () => {
            throw new Error()
          },
        },
      ],
    })
    equal(result.checks[0].status, CheckStatus.Error)
  })
  test('Checks start in the same tick', async () => {
    let started = false
    const pending = check({
      checks: [
        {
          id: 'a',
          fn: () => {
            started = true
          },
        },
      ],
    })
    equal(started, true)
    await pending
  })
})
