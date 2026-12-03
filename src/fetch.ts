import { check, Option, Result } from './healthz'
import { negotiate, serialize } from './http'

/** Any Fetch `Request`: undici, Bun, Deno, Hono's `c.req.raw`, the DOM one. */
export type FetchRequest = { headers: { get(name: string): string | null } }

/** `Option` plus `transformResult`, for `handler()`. */
export interface HandlerOption extends Option {
  /** Rewrites the result before it is serialized and its status code chosen. */
  transformResult?: (result: Result) => Result
}

/**
 * Serializes a `Result` to a Fetch `Response`: HTML when `Accept` contains
 * `html`, `application/health+json` when asked for, JSON otherwise or when no
 * request is given. Status 200 when healthy, 500 otherwise.
 *
 * @example
 * return response(await check({ checks }), request)
 */
export function response(result: Result, request?: FetchRequest): Response {
  const { status, contentType, body } = serialize(
    result,
    negotiate(request?.headers.get('accept')),
  )
  return new Response(body, {
    status,
    headers: { 'content-type': contentType },
  })
}

/**
 * Fetch-standard handler for Hono, Bun.serve, Deno.serve and Next.js route
 * handlers. It answers every request it gets; route it with your framework.
 *
 * @example
 * export const GET = handler({ checks: [db] })
 */
export function handler(
  option?: HandlerOption,
): (request: FetchRequest) => Promise<Response> {
  const transform = option?.transformResult ?? ((x: Result) => x)
  return async (request) => response(transform(await check(option)), request)
}
