import { CheckStatus, MASKED, Result, Status } from './healthz'
import { formatOutput, outputText } from './output'
import { serializeHtml } from './serialize.html'
import { libVersion } from './version'

/** Shape of the default JSON body served by `express()` and `handler()`. */
export interface JsonResult {
  status: 'OK' | 'NOT_OK'
  /** node-healthz's own version, not the application's. */
  version: string
  appName: string
  /** Present only when set. */
  envName?: string
  /** Present only when set. */
  buildVer?: string
  checks: Array<{
    id: string
    status: 'OK' | 'ERROR' | 'TIMEOUT' | 'UNKNOWN'
    required: boolean
    /** Latency, formatted like `1,003ms`. */
    t: string
    /** JSON-safe check output, or `MASKED` when `maskOutput` is on. */
    output: unknown
  }>
}

const checkStatus = (status: CheckStatus) => {
  if (status === CheckStatus.Ok) return 'OK'
  if (status === CheckStatus.Error) return 'ERROR'
  if (status === CheckStatus.Timeout) return 'TIMEOUT'
  return 'UNKNOWN'
}

/**
 * Serializes a `Result` to the JSON body the middleware serves. Returns an
 * object, not a string.
 *
 * @example
 * res.end(JSON.stringify(json(result)))
 */
export function jsonResult(result: Result): JsonResult {
  return {
    status: result.status === Status.Healthy ? 'OK' : 'NOT_OK',
    version: libVersion,
    appName: result.appName,
    ...(result.envName ? { envName: result.envName } : {}),
    ...(result.buildVer ? { buildVer: result.buildVer } : {}),
    checks: result.checks.map((x) => ({
      id: x.id,
      status: checkStatus(x.status),
      required: x.required,
      t: `${Number(x.latency).toLocaleString()}ms`,
      output: formatOutput(x.output),
    })),
  }
}

/**
 * Body for `application/health+json`, the shape of the expired IETF draft
 * "Health Check Response Format for HTTP APIs" (draft-inadarei).
 */
export interface HealthJsonResult {
  status: 'pass' | 'fail'
  checks: Record<
    string,
    Array<{
      componentType: 'component'
      observedValue: number
      observedUnit: 'ms'
      status: 'pass' | 'fail'
      time: string
      /** Present only for a failed check whose output is not masked. */
      output?: string
    }>
  >
}

/**
 * Serializes a `Result` to the `application/health+json` body. Returns an
 * object, not a string.
 *
 * @example
 * res.setHeader('content-type', 'application/health+json')
 * res.end(JSON.stringify(healthJson(result)))
 */
export function healthJson(result: Result): HealthJsonResult {
  // Result has no per-check timestamp; all readings come from one check() call.
  const time = new Date().toISOString()
  const checks: HealthJsonResult['checks'] = {}
  for (const x of result.checks) {
    const output = x.status === CheckStatus.Error && x.output !== MASKED
    // An id containing ':' makes the key ambiguous; documented, not rejected.
    checks[`${x.id}:responseTime`] = [
      {
        componentType: 'component',
        observedValue: x.latency,
        observedUnit: 'ms',
        status: x.status === CheckStatus.Ok ? 'pass' : 'fail',
        time,
        ...(output ? { output: outputText(x.output) } : {}),
      },
    ]
  }
  return {
    status: result.status === Status.Healthy ? 'pass' : 'fail',
    checks,
  }
}

/**
 * Renders a `Result` as the self-contained HTML dashboard.
 *
 * @example
 * res.end(html(result))
 */
export function htmlResult(result: Result): string {
  return serializeHtml.result(result)
}

/**
 * 200 when healthy, 500 otherwise.
 *
 * @example
 * res.statusCode = status(result)
 */
export function resultStatusCode(result: Result): 200 | 500 {
  return result.status === Status.Healthy ? 200 : 500
}

export type Format = 'health+json' | 'html' | 'json'

export function negotiate(accept: string | null | undefined): Format {
  if (accept?.includes('application/health+json')) return 'health+json'
  if (accept?.includes('html')) return 'html'
  return 'json'
}

export const contentType: Record<Format, string> = {
  'health+json': 'application/health+json; charset=utf-8',
  html: 'text/html; charset=utf-8',
  json: 'application/json; charset=utf-8',
}

export function serialize(result: Result, format: Format) {
  const body =
    format === 'html'
      ? htmlResult(result)
      : JSON.stringify(
          format === 'health+json' ? healthJson(result) : jsonResult(result),
        )
  return {
    status: resultStatusCode(result),
    contentType: contentType[format],
    body,
  }
}
