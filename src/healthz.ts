export type Healthz = () => Promise<Result>

/**
 * Placeholder used as `output` of checks with `maskOutput` on (the default).
 */
export const MASKED = '<masked>'

export enum Status {
  Healthy,
  Unhealthy,
}

export interface Identity {
  /**
   * Human-readable service name. Defaults to `'app'` when not provided, so it
   * is always rendered.
   */
  appName?: string
  /**
   * Deployment environment (e.g. `production`). Omitted entirely when unset.
   */
  envName?: string
  /**
   * Deployed build identifier — a version, tag, or commit SHA. Omitted
   * entirely when unset.
   */
  buildVer?: string
}

type ResolvedIdentity = Identity & { appName: string }

export interface Config extends ResolvedIdentity {
  checks: Array<{
    id: string
    required: boolean
    fn: () => unknown
    maskOutput: boolean
    latencyLevels: [number, number]
    timeout: number
  }>
  timeout: number
}

export interface Result extends ResolvedIdentity {
  status: Status
  checks: CheckResult[]
}

/**
 * Latency tier from `latencyLevents` (`[low, high)` ms boundaries, default
 * `[100, 500]`).
 */
export enum LatencyStatus {
  Low,
  Medium,
  High,
}

export enum CheckStatus {
  Ok,
  Error,
  Timeout,
}

export interface CheckResult {
  id: string
  status: CheckStatus
  output: unknown
  rawOutput: unknown
  required: boolean
  /**
   * Milliseconds it took the check to finish. Wall clock time.
   */
  latency: number
  latencyStatus: LatencyStatus
}

/**
 * One health check.
 *
 * @example
 * const db: Check = { id: 'postgres', required: true, fn: () => pool.query('select 1') }
 */
export interface Check {
  /**
   * Unique identifier of the check.
   * There cannot be multiple checks with the same ID.
   */
  id: string
  /**
   * Health check function, sync or async. A throw or rejection marks the
   * check as Error; any returned value (including `false`) is Ok and becomes
   * the output. A timeout cannot interrupt synchronous work, so keep sync
   * checks to cheap in-memory reads.
   */
  fn: () => unknown
  /**
   * Boolean that if any health check with TRUE fails, entire health check
   * is considered as Unhealthy.
   * @default false
   */
  required?: boolean
  /**
   * Boolean that if TRUE, check output will be masked and the return/thrown
   * value from the `fn` won't be used.
   * @default true
   */
  maskOutput?: boolean
  /**
   * Latency levels for Low, Medium and High latency.
   * It is expected that [0] < [1]. For example `latency < [0]` -> Low,
   * `latency >= [0] && latency < [1]` -> medium, everything else is High
   * @default [100, 500]
   */
  latencyLevents?: [number, number]
  /**
   * How many milliseconds to wait for this check to complete, overriding
   * the top-level `timeout`. Raw millisecond value passed to the timer.
   * Falls back to the top-level `timeout`, then its default.
   */
  timeout?: number
}

/** Options for `check()`. */
export interface Option extends Identity {
  /**
   * Array of health checks.
   */
  checks?: Check[]
  /**
   * How many milliseconds to wait for the check to complete. It if fails
   * to finish within this time, check status will be Timeout.
   * @default 5_000
   **/
  timeout?: number
}

export function createConfig(option?: Option): Config {
  const timeout = option?.timeout ?? 5_000
  return {
    checks:
      option?.checks?.map((x) => ({
        id: x.id,
        required: x.required ?? false,
        fn: x.fn,
        maskOutput: x.maskOutput ?? true,
        latencyLevels: x.latencyLevents ?? [100, 500],
        timeout: x.timeout ?? timeout,
      })) ?? [],
    timeout,
    appName: option?.appName ?? 'app',
    envName: option?.envName,
    buildVer: option?.buildVer,
  }
}

/**
 * Runs all checks concurrently and resolves to a `Result`. It never rejects
 * because of a failing check.
 *
 * @example
 * const result = await check({ checks: [{ id: 'db', required: true, fn: pingDb }] })
 */
export function check(option?: Option): Promise<Result> {
  const config = createConfig(option)
  return checkForConfig(config)
}

type RawCheckResult = Pick<CheckResult, 'latency' | 'rawOutput' | 'status'>

async function checkForConfig(config: Config): Promise<Result> {
  const t0 = Date.now()
  const results = await Promise.all(
    config.checks.map((x) => {
      const timeout = createTimeout(x.timeout)
      return Promise.race<RawCheckResult>([
        new Promise((resolve) => resolve(x.fn()))
          .then<RawCheckResult>((rawOutput) => ({
            status: CheckStatus.Ok,
            rawOutput,
            latency: Date.now() - t0,
          }))
          .catch<RawCheckResult>((rawOutput) => ({
            status: CheckStatus.Error,
            rawOutput,
            latency: Date.now() - t0,
          })),
        timeout.promise,
      ]).finally(() => timeout.clear())
    }),
  )
  return {
    status: results.find(
      (x, i) => config.checks[i].required && x.status !== CheckStatus.Ok,
    )
      ? Status.Unhealthy
      : Status.Healthy,
    appName: config.appName,
    envName: config.envName,
    buildVer: config.buildVer,
    checks: config.checks.map((x, i) => ({
      id: x.id,
      status: results[i].status,
      output: x.maskOutput ? MASKED : results[i].rawOutput,
      rawOutput: results[i].rawOutput,
      latency: results[i].latency,
      required: x.required,
      latencyStatus: latencyStatus(x.latencyLevels, results[i].latency),
    })),
  }
}

function latencyStatus(
  levels: [number, number],
  latency: number,
): LatencyStatus {
  if (latency < levels[0]) return LatencyStatus.Low
  if (latency < levels[1]) return LatencyStatus.Medium
  return LatencyStatus.High
}

function createTimeout(ms: number) {
  let ref: NodeJS.Timeout
  return {
    promise: new Promise<RawCheckResult>((resolve) => {
      ref = setTimeout(
        () =>
          resolve({
            status: CheckStatus.Timeout,
            rawOutput: undefined,
            latency: ms,
          }),
        ms,
      )
    }),
    clear() {
      clearTimeout(ref)
    },
  }
}
