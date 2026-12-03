import test, { describe } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert'
import { runInNewContext } from 'node:vm'
import { formatOutput, outputText } from './output'
import { MASKED } from './healthz'

const coded = (message: string, code: unknown, extra = {}) =>
  Object.assign(new Error(message), { code }, extra)

describe('formatOutput', () => {
  test('Error keeps name and message, no stack', () => {
    deepEqual(formatOutput(new Error('boom')), {
      name: 'Error',
      message: 'boom',
    })
  })
  test('Error keeps a string code and drops ad-hoc fields', () => {
    const error = coded('connect ECONNREFUSED', 'ECONNREFUSED', {
      errno: -61,
      syscall: 'connect',
      address: '10.0.0.12',
      port: 5432,
    })
    deepEqual(formatOutput(error), {
      name: 'Error',
      message: 'connect ECONNREFUSED',
      code: 'ECONNREFUSED',
    })
    equal('code' in (formatOutput(coded('x', 42)) as object), false)
  })
  test('Subclass names', () => {
    class DbError extends Error {
      name = 'DbError'
    }
    equal((formatOutput(new TypeError('t')) as Error).name, 'TypeError')
    equal((formatOutput(new DbError('d')) as Error).name, 'DbError')
  })
  test('Cause chain, in key order', () => {
    const formatted = formatOutput(
      new Error('a', { cause: new Error('b', { cause: 'c' }) }),
    )
    deepEqual(formatted, {
      name: 'Error',
      message: 'a',
      cause: { name: 'Error', message: 'b', cause: 'c' },
    })
    deepEqual(Object.keys(formatted as object), ['name', 'message', 'cause'])
  })
  test('Self cause is circular', () => {
    const error = new Error('a')
    error.cause = error
    equal((formatOutput(error) as { cause: unknown }).cause, '[Circular]')
  })
  test('Cause chain stops at five levels', () => {
    let error = new Error('7')
    for (let i = 6; i > 0; i--) error = new Error(String(i), { cause: error })
    let level = formatOutput(error) as { cause: unknown }
    for (let i = 1; i < 5; i++) level = level.cause as { cause: unknown }
    equal(level.cause, '[Error]')
  })
  test('Cross-realm Error', () => {
    deepEqual(formatOutput(runInNewContext('new Error("x")')), {
      name: 'Error',
      message: 'x',
    })
  })
  test('AggregateError keeps its errors', () => {
    const error = Object.assign(
      new AggregateError(
        [coded('connect ECONNREFUSED ::1:1', 'ECONNREFUSED')],
        '',
      ),
      { code: 'ECONNREFUSED' },
    )
    deepEqual(formatOutput(error), {
      name: 'AggregateError',
      message: '',
      code: 'ECONNREFUSED',
      errors: [
        {
          name: 'Error',
          message: 'connect ECONNREFUSED ::1:1',
          code: 'ECONNREFUSED',
        },
      ],
    })
  })
  test('Cycles become [Circular], shared siblings do not', () => {
    const a: Record<string, unknown> = { x: 1 }
    a.self = a
    deepEqual(formatOutput(a), { x: 1, self: '[Circular]' })
    const shared = { v: 1 }
    deepEqual(formatOutput({ a: shared, b: shared }), {
      a: { v: 1 },
      b: { v: 1 },
    })
  })
  test('bigint, symbol, function', () => {
    deepEqual(formatOutput({ n: 10n }), { n: '10' })
    equal(formatOutput(Symbol('x')), 'Symbol(x)')
    equal(
      formatOutput(function foo() {}),
      '[Function: foo]',
    )
    equal(formatOutput([() => {}][0]), '[Function]')
  })
  test('Non-finite numbers and primitives', () => {
    equal(formatOutput(NaN), 'NaN')
    equal(formatOutput(Infinity), 'Infinity')
    equal(formatOutput(-Infinity), '-Infinity')
    equal(formatOutput(null), null)
    equal(formatOutput(true), true)
    equal(formatOutput(3), 3)
    equal(formatOutput(undefined), undefined)
    equal(formatOutput(MASKED), MASKED)
  })
  test('Strings are capped at 1000 characters', () => {
    const s = 'x'.repeat(1000)
    equal(formatOutput(s), s)
    equal(formatOutput(s + 'y'), s + '… (+1 chars)')
    equal(formatOutput('x'.repeat(5000)), s + '… (+4000 chars)')
  })
  test('Truncation never splits a surrogate pair', () => {
    const formatted = formatOutput('x'.repeat(999) + '😀' + 'x') as string
    equal(formatted, 'x'.repeat(999) + '… (+3 chars)')
  })
  test('Nesting is capped at five levels', () => {
    deepEqual(formatOutput({ a: { b: { c: { d: { e: { f: 1 } } } } } }), {
      a: { b: { c: { d: { e: '[Object]' } } } },
    })
    deepEqual(formatOutput([[[[[[1]]]]]]), [[[[['[Array]']]]]])
  })
  test('Buffers and dates', () => {
    equal(formatOutput(Buffer.alloc(1024)), '[Buffer 1024 bytes]')
    equal(formatOutput(new Uint8Array(16)), '[Uint8Array 16 bytes]')
    equal(formatOutput(new Date(0)), '1970-01-01T00:00:00.000Z')
    equal(formatOutput(new Date(NaN)), 'Invalid Date')
  })
  test('toJSON is honoured, a throwing one is unserializable', () => {
    deepEqual(formatOutput({ toJSON: () => ({ id: 'x' }) }), { id: 'x' })
    equal(
      formatOutput({
        toJSON() {
          throw new Error()
        },
      }),
      '[Unserializable]',
    )
    const self = {
      toJSON() {
        return this
      },
    }
    equal(formatOutput(self), '[Circular]')
  })
  test('Map and Set', () => {
    deepEqual(formatOutput(new Map([[1, 'a']])), { '1': 'a' })
    deepEqual(formatOutput(new Set([1, 2])), [1, 2])
  })
  test('A throwing getter only loses its own key', () => {
    const value = {
      ok: 1,
      get bad() {
        throw new Error()
      },
    }
    deepEqual(formatOutput(value), { ok: 1, bad: '[Unserializable]' })
  })
  test('Idempotent', () => {
    const cyclic: Record<string, unknown> = { n: 1n }
    cyclic.self = cyclic
    const value = new Error('a', { cause: cyclic })
    deepEqual(formatOutput(formatOutput(value)), formatOutput(value))
    const long = { s: 'x'.repeat(5000) }
    deepEqual(formatOutput(formatOutput(long)), formatOutput(long))
  })
  test('Result always stringifies', () => {
    const cyclic: Record<string, unknown> = { n: 1n }
    cyclic.self = cyclic
    ok(JSON.stringify(formatOutput(cyclic)))
  })
})

describe('outputText', () => {
  test('Empty and plain', () => {
    equal(outputText(undefined), '')
    equal(outputText(null), '')
    equal(outputText('plain'), 'plain')
  })
  test('Error lines', () => {
    equal(outputText(new Error('boom')), 'Error: boom')
    equal(
      outputText(coded('connect ECONNREFUSED 10.0.0.12:5432', 'ECONNREFUSED')),
      'Error [ECONNREFUSED]: connect ECONNREFUSED 10.0.0.12:5432',
    )
  })
  test('Empty-message AggregateError lists its errors', () => {
    const error = Object.assign(
      new AggregateError(
        [
          coded('connect ECONNREFUSED ::1:1', 'ECONNREFUSED'),
          coded('connect ECONNREFUSED 127.0.0.1:1', 'ECONNREFUSED'),
        ],
        '',
      ),
      { code: 'ECONNREFUSED' },
    )
    equal(
      outputText(error),
      'AggregateError [ECONNREFUSED]\n' +
        '  Error [ECONNREFUSED]: connect ECONNREFUSED ::1:1\n' +
        '  Error [ECONNREFUSED]: connect ECONNREFUSED 127.0.0.1:1',
    )
  })
  test('Only real Errors read as error lines', () => {
    equal(
      outputText(
        new Error('a', { cause: { name: 'x', message: 'y', status: 500 } }),
      ),
      'Error: a\nCaused by: {"name":"x","message":"y","status":500}',
    )
  })
  test('Aggregated errors keep their causes', () => {
    const error = new AggregateError(
      [new Error('x', { cause: new Error('y') })],
      'all failed',
    )
    equal(
      outputText(error),
      'AggregateError: all failed\n  Error: x\n  Caused by: Error: y',
    )
  })
  test('Aggregated errors sit one level below their parent', () => {
    let value: unknown = new AggregateError([new Error('leaf')], '')
    for (let i = 0; i < 3; i++) value = { v: value }
    const level4 = (formatOutput(value) as any).v.v.v
    deepEqual(level4.errors, [{ name: 'Error', message: 'leaf' }])
  })
  test('Cause chain', () => {
    equal(
      outputText(new Error('a', { cause: new Error('b', { cause: 'c' }) })),
      'Error: a\nCaused by: Error: b\nCaused by: c',
    )
  })
  test('Objects as compact JSON', () => {
    equal(outputText({ a: 1 }), '{"a":1}')
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    ok(outputText(cyclic).includes('"[Circular]"'))
  })
  test('Long text is truncated', () => {
    ok(outputText('x'.repeat(5000)).endsWith('… (+4000 chars)'))
  })
})
