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
        {
          id: 'check',
          fn: () => new Promise((resolve) => setTimeout(resolve, 10)),
          latencyLevents: [20, 120],
        },
        {
          id: 'check',
          fn: () => new Promise((resolve) => setTimeout(resolve, 100)),
          latencyLevents: [20, 120],
        },
        {
          id: 'check',
          fn: () => new Promise((resolve) => setTimeout(resolve, 200)),
          latencyLevents: [20, 120],
        },
      ],
    })
    equal(result.checks[0].latencyStatus, LatencyStatus.Low)
    equal(result.checks[1].latencyStatus, LatencyStatus.Medium)
    equal(result.checks[2].latencyStatus, LatencyStatus.High)
  })
})
