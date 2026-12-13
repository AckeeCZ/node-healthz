const maxString = 1000
const maxDepth = 5
const unserializable = '[Unserializable]'

const truncated = /… \(\+\d+ chars\)$/

const truncate = (s: string): string => {
  if (s.length <= maxString) return s
  const match = truncated.exec(s)
  if (match && match.index <= maxString) return s
  const code = s.charCodeAt(maxString - 1)
  const cut = code >= 0xd800 && code <= 0xdbff ? maxString - 1 : maxString
  return `${s.slice(0, cut)}… (+${s.length - cut} chars)`
}

const isError = (value: unknown): value is Error =>
  value instanceof Error ||
  Object.prototype.toString.call(value) === '[object Error]'

const marker = (value: object): string => {
  if (isError(value)) return '[Error]'
  if (Array.isArray(value) || value instanceof Set) return '[Array]'
  return '[Object]'
}

function format(
  value: unknown,
  level: number,
  ancestors: Set<object>,
): unknown {
  try {
    switch (typeof value) {
      case 'undefined':
      case 'boolean':
        return value
      case 'number':
        return Number.isFinite(value) ? value : String(value)
      case 'string':
        return truncate(value)
      case 'bigint':
        return value.toString()
      case 'symbol':
        return truncate(value.toString())
      case 'function':
        return value.name ? `[Function: ${truncate(value.name)}]` : '[Function]'
    }
    if (value === null) return null
    const object = value as object
    if (ancestors.has(object)) return '[Circular]'
    if (ArrayBuffer.isView(object))
      return `[${object.constructor?.name ?? 'Buffer'} ${object.byteLength} bytes]`
    if (object instanceof Date)
      return Number.isNaN(object.getTime())
        ? 'Invalid Date'
        : object.toISOString()
    if (level > maxDepth) return marker(object)
    ancestors.add(object)
    try {
      return container(object, level, ancestors)
    } finally {
      ancestors.delete(object)
    }
  } catch {
    return unserializable
  }
}

function container(object: object, level: number, ancestors: Set<object>) {
  const next = (x: unknown) => format(x, level + 1, ancestors)
  if (isError(object)) return describeError(object, next)
  const toJSON = (object as { toJSON?: unknown }).toJSON
  if (typeof toJSON === 'function')
    return format(toJSON.call(object), level, ancestors)
  if (Array.isArray(object)) return object.map(next)
  if (object instanceof Set) return [...object].map(next)
  if (object instanceof Map)
    return Object.fromEntries(
      [...object].map(([key, x]) => [String(key), next(x)]),
    )
  return Object.fromEntries(
    Object.keys(object).map((key) => [key, entry(object, key, next)]),
  )
}

const entry = (object: object, key: string, next: (x: unknown) => unknown) => {
  try {
    return next((object as Record<string, unknown>)[key])
  } catch {
    return unserializable
  }
}

function describeError(err: Error, next: (x: unknown) => unknown) {
  const { code, cause, errors } = err as Error & {
    code?: unknown
    cause?: unknown
    errors?: unknown
  }
  const formatted = {
    name: truncate(String(err.name)),
    message: truncate(String(err.message)),
    ...(typeof code === 'string' ? { code: truncate(code) } : {}),
    ...(cause !== undefined ? { cause: next(cause) } : {}),
    ...(Array.isArray(errors) ? { errors: errors.map(next) } : {}),
  }
  formattedErrors.add(formatted)
  return formatted
}

export function formatOutput(value: unknown): unknown {
  return format(value, 1, new Set())
}

type FormattedError = {
  name: string
  message: string
  code?: string
  cause?: unknown
  errors?: unknown[]
}

const formattedErrors = new WeakSet<object>()

const errorLine = ({ name, code, message }: FormattedError): string =>
  `${name}${code ? ` [${code}]` : ''}${message ? `: ${message}` : ''}`

const isFormattedError = (x: unknown): x is FormattedError =>
  typeof x === 'object' && x !== null && formattedErrors.has(x)

const textOf = (x: unknown): string =>
  typeof x === 'string' ? x : (JSON.stringify(x) ?? '')

function errorText(err: FormattedError): string {
  const lines = [errorLine(err)]
  for (const x of err.errors ?? [])
    for (const line of (isFormattedError(x) ? errorText(x) : textOf(x)).split(
      '\n',
    ))
      lines.push(`  ${line}`)
  if (err.cause !== undefined)
    lines.push(
      `Caused by: ${isFormattedError(err.cause) ? errorText(err.cause) : textOf(err.cause)}`,
    )
  return lines.join('\n')
}

export function outputText(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return truncate(value)
  try {
    const formatted = formatOutput(value)
    if (isError(value) && isFormattedError(formatted))
      return truncate(errorText(formatted))
    return truncate(textOf(formatted))
  } catch {
    return unserializable
  }
}
