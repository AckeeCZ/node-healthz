import test, { describe } from 'node:test'
import { equal, ok } from 'node:assert'
import { serializeHtml } from './serialize.html'
import { libVersion } from './version'
import { resultStatusCode } from './http'
import {
  CheckResult,
  CheckStatus,
  LatencyStatus,
  MASKED,
  Result,
  Status,
} from './healthz'

const checkResult = (partial: Partial<CheckResult>): CheckResult => ({
  id: 'check',
  status: CheckStatus.Ok,
  output: MASKED,
  rawOutput: undefined,
  required: false,
  latency: 1,
  latencyStatus: LatencyStatus.Low,
  ...partial,
})

const resultWith = (...checks: CheckResult[]): Result => ({
  status: Status.Healthy,
  appName: 'app',
  checks,
})

const resultOf = (
  partial: Partial<Result>,
  ...checks: CheckResult[]
): Result => ({ ...resultWith(...checks), ...partial })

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
      resultWith(
        checkResult({
          status: CheckStatus.Error,
          output: '"><img src=x onerror=alert(1)>',
        }),
      ),
    )
    ok(html.includes('&quot;&gt;&lt;img'))
    ok(!html.includes('"><img'))
    ok(!html.includes('<img'))
  })
  test('Escapes quotes in id and output', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({
          id: `it's "quoted"`,
          status: CheckStatus.Error,
          output: `o'ut "put"`,
        }),
      ),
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

  test('Bubble attribute cannot be broken out of', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({
          status: CheckStatus.Error,
          output: '" onmouseover="alert(1)',
        }),
      ),
    )
    ok(html.includes('data-tip="&quot; onmouseover=&quot;alert(1)"'))
    ok(!html.includes('onmouseover="'))
  })
  test('Identity values are HTML-escaped in title and footer', () => {
    const html = serializeHtml.result(
      resultOf(
        { appName: '<script>', envName: `"x'`, buildVer: '<i>' },
        checkResult({}),
      ),
    )
    ok(!html.includes('<script>'))
    ok(!html.includes('<i>'))
    ok(html.includes('<title>All systems go · &lt;script&gt;</title>'))
    ok(html.includes('&lt;script&gt; · &quot;x&#39; · build &lt;i&gt;'))
  })

  const states = [
    resultWith(checkResult({})),
    resultWith(checkResult({ status: CheckStatus.Error })),
    resultOf(
      { status: Status.Unhealthy },
      checkResult({ status: CheckStatus.Error, required: true }),
    ),
  ]
  test('Every state is self-contained', () => {
    for (const result of states) {
      const html = serializeHtml.result(result)
      for (const banned of [
        '<script',
        '<link',
        '<img',
        'data:',
        'http://',
        'https://',
      ])
        ok(!html.includes(banned), banned)
      equal(html.split('<style>').length - 1, 1)
    }
  })
  test('Theme follows the color scheme, not the state', () => {
    const html = serializeHtml.result(states[0])
    ok(html.includes('@media (prefers-color-scheme:dark)'))
    ok(html.includes('color-scheme:light dark'))
    ok(!html.includes('gradient'))
  })

  const okIcon = 'M16.5 24.5l5 5 10-11'
  const badIcon = 'M18 18l12 12M30 18L18 30'
  const warnIcon = '<polygon'
  test('All passing renders the ok state without a status code', () => {
    const html = serializeHtml.result(
      resultWith(...[1, 2, 3, 4].map(() => checkResult({}))),
    )
    ok(html.includes('<h1>All systems go</h1>'))
    ok(html.includes('<div class="sum">4 of 4 checks passing</div>'))
    ok(html.includes(okIcon))
    ok(!html.includes(badIcon) && !html.includes(warnIcon))
    ok(html.includes('<title>All systems go · app</title>'))
  })
  test('Healthy with failing optional checks renders the warn state', () => {
    const result = resultWith(
      checkResult({}),
      checkResult({}),
      checkResult({ status: CheckStatus.Error }),
      checkResult({ status: CheckStatus.Timeout }),
    )
    const html = serializeHtml.result(result)
    ok(html.includes('<h1>Running, with issues</h1>'))
    ok(
      html.includes(`2 of 4 checks passing · HTTP ${resultStatusCode(result)}`),
    )
    ok(html.includes(warnIcon))
    ok(!html.includes(okIcon) && !html.includes(badIcon))
  })
  test('Unhealthy renders the bad state with the real status code', () => {
    const result = resultOf(
      { status: Status.Unhealthy },
      checkResult({ status: CheckStatus.Error, required: true }),
      checkResult({}),
    )
    const html = serializeHtml.result(result)
    ok(html.includes('<h1>Service is down</h1>'))
    ok(
      html.includes(`1 of 2 checks passing · HTTP ${resultStatusCode(result)}`),
    )
    ok(html.includes(badIcon))
    ok(!html.includes(okIcon) && !html.includes(warnIcon))
  })
  test('State follows result.status, not the checks', () => {
    const html = serializeHtml.result(
      resultOf({ status: Status.Unhealthy }, checkResult({}), checkResult({})),
    )
    ok(html.includes('<h1>Service is down</h1>'))
    ok(html.includes('2 of 2 checks passing · HTTP 500'))
  })
  test('Zero checks', () => {
    const html = serializeHtml.result(resultWith())
    ok(html.includes('<div class="sum">No checks configured</div>'))
    ok(html.includes(okIcon))
    ok(!html.includes('class="row'))
  })
  test('Exactly one hidden state icon', () => {
    const html = serializeHtml.result(states[2])
    equal(html.split('class="state"').length - 1, 1)
    ok(
      html.includes(
        '<svg class="state" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">',
      ),
    )
  })
  test('Title without an appName is the headline', () => {
    const html = serializeHtml.result(
      resultOf({ appName: '' }, checkResult({})),
    )
    ok(html.includes('<title>All systems go</title>'))
  })

  test('Error row has glyph, red name and Failed', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: 'boom' })),
    )
    ok(html.includes('<div class="row bad">'))
    ok(html.includes('M3 3l6 6M9 3L3 9'))
    ok(html.includes('<b>Failed</b>'))
  })
  test('Timeout row reads from latency, never output', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({
          status: CheckStatus.Timeout,
          latency: 2000,
          output: 'nope',
        }),
      ),
    )
    ok(html.includes('<div class="row bad">'))
    ok(html.includes('<circle cx="6" cy="6"'))
    ok(html.includes('<b>Timed out</b> after 2,000 ms'))
    ok(!html.includes('nope'))
  })
  test('Timeout without a finite latency', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Timeout, latency: NaN })),
    )
    ok(html.includes('<b>Timed out</b></div>'))
  })
  test('Reasons keep a space after the label as plain text', () => {
    const text = (x: Partial<CheckResult>) =>
      serializeHtml
        .result(resultWith(checkResult(x)))
        .match(/<div class="why">(.*?)<\/div>/)?.[1]
        .replace(/<[^>]+>/g, '')
    equal(
      text({ status: CheckStatus.Timeout, latency: 2000 }),
      'Timed out after 2,000 ms',
    )
    equal(text({ status: CheckStatus.Error, output: 'boom' }), 'Failed boom')
    equal(
      text({ status: CheckStatus.Error, output: MASKED }),
      'Failed output masked',
    )
  })
  test('Masked output is never shown', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: MASKED })),
    )
    ok(html.includes('data-tip="[MASKED]"><span>output masked</span>'))
    ok(!html.includes('&lt;masked&gt;'))
  })
  test('Empty output has no tip', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: undefined })),
    )
    ok(html.includes('<b>Failed</b></div>'))
    ok(!html.includes('class="tip"'))
  })
  test('Multi-line output shows the first line, tip holds all', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ status: CheckStatus.Error, output: 'boom\n  at <x>' }),
      ),
    )
    ok(html.includes('data-tip="boom\n  at &lt;x&gt;"><span>boom</span>'))
  })
  test('Errors read Name [code]: message, causes only in the tip', () => {
    const error = Object.assign(
      new Error('connect ECONNREFUSED 10.0.0.12:5432', {
        cause: new Error('inner'),
      }),
      { code: 'ECONNREFUSED' },
    )
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: error })),
    )
    ok(
      html.includes(
        '<span>Error [ECONNREFUSED]: connect ECONNREFUSED 10.0.0.12:5432</span>',
      ),
    )
    ok(html.includes('Caused by: Error: inner"'))
  })
  test('Objects render as JSON, cycles do not throw', () => {
    const cyclic: Record<string, unknown> = { a: 1 }
    cyclic.self = cyclic
    const html = serializeHtml.result(
      resultWith(
        checkResult({ status: CheckStatus.Error, output: { a: 1 } }),
        checkResult({ status: CheckStatus.Error, output: cyclic }),
      ),
    )
    ok(html.includes('{&quot;a&quot;:1}'))
    ok(html.includes('[Circular]'))
    ok(!html.includes('[object Object]'))
  })
  test('rawOutput never leaks into the HTML', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({
          status: CheckStatus.Error,
          output: MASKED,
          rawOutput: 'secret',
        }),
      ),
    )
    ok(!html.includes('secret'))
  })
  test('Ok rows have no reason line', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(!html.includes('class="why"'))
  })
  test('Only optional checks are labelled', () => {
    const optional = serializeHtml.result(resultWith(checkResult({})))
    ok(optional.includes('<span class="opt">optional</span>'))
    const required = serializeHtml.result(
      resultWith(checkResult({ required: true })),
    )
    ok(!required.includes('class="opt"'))
    ok(!required.includes('Required'))
  })
  test('Latency tiers carry a text label above low', () => {
    const html = (latencyStatus: LatencyStatus, latency = 1) =>
      serializeHtml.result(resultWith(checkResult({ latencyStatus, latency })))
    ok(html(LatencyStatus.Low).includes('<span class="lat low">1 ms</span>'))
    ok(!html(LatencyStatus.Low).includes('class="tier"'))
    ok(
      html(LatencyStatus.Medium).includes(
        '<span class="lat medium"><span class="tier">medium</span>',
      ),
    )
    ok(
      html(LatencyStatus.High, 1234).includes(
        '<span class="tier">high</span>1,234 ms',
      ),
    )
  })

  test('Footer with defaults', () => {
    const html = serializeHtml.result(resultWith())
    ok(html.includes(`<footer>app · node-healthz ${libVersion}</footer>`))
  })
  test('Footer with full identity', () => {
    const html = serializeHtml.result(
      resultOf({ appName: 'svc', envName: 'prod', buildVer: 'abc123' }),
    )
    ok(
      html.includes(
        `<footer>svc · prod · build abc123 · node-healthz ${libVersion}</footer>`,
      ),
    )
  })
  test('Footer skips absent and empty parts', () => {
    const env = serializeHtml.result(
      resultOf({ envName: 'prod', buildVer: '' }),
    )
    ok(env.includes(`<footer>app · prod · node-healthz ${libVersion}</footer>`))
    const build = serializeHtml.result(
      resultOf({ envName: '', buildVer: 'b1' }),
    )
    ok(
      build.includes(
        `<footer>app · build b1 · node-healthz ${libVersion}</footer>`,
      ),
    )
  })
})
