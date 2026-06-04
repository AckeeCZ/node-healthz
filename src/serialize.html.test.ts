import test, { describe } from 'node:test'
import { ok } from 'node:assert'
import { serializeHtml } from './serialize.html'
import {
  CheckResult,
  CheckStatus,
  LatencyStatus,
  Result,
  Status,
} from './healthz'

const checkResult = (partial: Partial<CheckResult>): CheckResult => ({
  id: 'check',
  status: CheckStatus.Ok,
  output: '<masked>',
  rawOutput: undefined,
  required: false,
  latency: 1,
  latencyStatus: LatencyStatus.Low,
  ...partial,
})

const resultWith = (...checks: CheckResult[]): Result => ({
  status: Status.Healthy,
  checks,
})

describe('serialize.html', () => {
  test('Escapes script tags in check id', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ id: '<script>alert(1)</script>' })),
    )
    ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    ok(!html.includes('<script>'))
  })
  test('Escapes attribute breakout in unmasked output', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ output: '"><img src=x onerror=alert(1)>' })),
    )
    ok(html.includes('&quot;&gt;&lt;img'))
    ok(!html.includes('"><img'))
    ok(!html.includes('<img'))
  })
  test('Escapes quotes in id and output', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ id: `it's "quoted"`, output: `o'ut "put"` })),
    )
    ok(html.includes('it&#39;s &quot;quoted&quot;'))
    ok(html.includes('o&#39;ut &quot;put&quot;'))
  })
  test('Escapes ampersand exactly once', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ id: 'Tom & Jerry' }),
        checkResult({ id: 'pre-encoded &amp;' }),
      ),
    )
    ok(html.includes('Tom &amp; Jerry'))
    ok(!html.includes('Tom &amp;amp; Jerry'))
    ok(html.includes('pre-encoded &amp;amp;'))
  })
})
