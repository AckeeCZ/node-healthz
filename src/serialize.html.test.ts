import test, { describe } from 'node:test'
import { equal, ok } from 'node:assert'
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
  test('Document is self-contained — no external URLs, links, or scripts', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(!html.includes('cdn.jsdelivr.net'))
    ok(!html.includes('http://'))
    ok(!html.includes('https://'))
    ok(!html.includes('<link'))
    ok(!html.includes('<script'))
    ok(!html.includes('bi-'))
    equal(html.split('<style>').length - 1, 1)
  })
  test('Overall status renders the matching glyph', () => {
    const healthy = serializeHtml.result(resultWith(checkResult({})))
    ok(healthy.includes(`<div class="health">\n      <span class="ok">`))
    const unhealthy = serializeHtml.result({
      status: Status.Unhealthy,
      checks: [checkResult({ status: CheckStatus.Error, required: true })],
    })
    ok(unhealthy.includes(`<div class="health">\n      <span class="bad">`))
  })
  test('Check status renders the matching glyph and tooltip', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ status: CheckStatus.Ok, output: 'up' }),
        checkResult({ status: CheckStatus.Error, output: 'down' }),
        checkResult({ status: CheckStatus.Timeout, output: 'late' }),
      ),
    )
    ok(html.includes('<span class="ok" title="up">'))
    ok(html.includes('<span class="bad" title="down">'))
    ok(html.includes('<span class="muted" title="late">'))
  })
  test('Latency pill color follows latency status', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ latencyStatus: LatencyStatus.Low, latency: 5 }),
        checkResult({ latencyStatus: LatencyStatus.Medium, latency: 200 }),
        checkResult({ latencyStatus: LatencyStatus.High, latency: 900 }),
      ),
    )
    ok(html.includes('<span class="pill pill-ok">5 ms'))
    ok(html.includes('<span class="pill pill-warn">200 ms'))
    ok(html.includes('<span class="pill pill-bad">900 ms'))
  })
  test('Empty checks render header and legend without throwing', () => {
    const html = serializeHtml.result(resultWith())
    ok(html.includes('class="legend"'))
    ok(html.includes('class="list"'))
  })
})
