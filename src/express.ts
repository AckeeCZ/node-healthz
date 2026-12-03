import { check, Result } from './healthz'
import { HandlerOption } from './fetch'
import { jsonResult, negotiate, resultStatusCode, serialize } from './http'

/** `Option` plus `path` and `transformResult`, for `express()`. */
export interface ExpressOption extends HandlerOption {
  /**
   * Pathname on which the healthz should be accessible.
   *
   * @default /healthz
   **/
  path?: string | RegExp
}

type Request = {
  header: (arg: string) => string | undefined
  query: Record<string, any>
  path: string
}

type Response = {
  status: (status: number) => Response
  type: (t: string) => any
  end: (t: string) => any
  json: (t: any) => any
}

/**
 * Express-style handler that serves the health report on `path` (JSON, or
 * HTML when `Accept` includes `html`) and calls `next()` for any other path.
 *
 * @example
 * app.use(express({ checks: [db] }))
 */
export function middleware<Req extends Request, Res extends Response>(
  option?: ExpressOption,
) {
  const transformResult = option?.transformResult ?? ((x: Result) => x)
  const match = routeMatcher(option?.path ?? '/healthz')
  return async function healthzmw(req: Req, res: Res, next: any) {
    try {
      if (!match(req)) {
        return next()
      }
      const health = transformResult(await check(option))
      const format = negotiate(req.header('accept'))
      res.status(resultStatusCode(health))
      if (format === 'json') {
        // res.json keeps Express's own JSON handling (ETag included).
        res.json(jsonResult(health))
        return
      }
      const { contentType, body } = serialize(health, format)
      res.type(contentType)
      res.end(body)
    } catch (error) {
      next(error)
    }
  }
}

function routeMatcher(matcher: RegExp | string): (req: Request) => boolean {
  if (typeof matcher === 'string') {
    return (req: Request) => req.path === matcher
  }
  if (matcher instanceof RegExp) {
    return (req: Request) => matcher.test(req.path)
  }
  throw new Error('Unsupported route matcher')
}
