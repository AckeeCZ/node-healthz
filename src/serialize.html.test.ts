import test, { describe } from 'node:test'
import { equal, ok } from 'node:assert'
import { serializeHtml } from './serialize.html'
import { libVersion } from './version'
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
  test('Healthy hero renders verdict, glyph, and all-passing sub-line', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({}),
        checkResult({}),
        checkResult({}),
        checkResult({}),
      ),
    )
    ok(html.includes('class="hero ok"'))
    ok(html.includes('All systems operational'))
    ok(html.includes('<div class="glyphline">✓</div>'))
    ok(html.includes('4 checks · all passing'))
    ok(!html.includes('class="hero bad"'))
    ok(!html.includes('class="hero warn"'))
    ok(!html.includes('class="y"'))
  })
  test('Unhealthy hero renders verdict, glyph, and failing sub-line', () => {
    const html = serializeHtml.result({
      status: Status.Unhealthy,
      appName: 'app',
      checks: [
        checkResult({}),
        checkResult({}),
        checkResult({ status: CheckStatus.Error, required: true }),
        checkResult({ status: CheckStatus.Timeout, required: true }),
      ],
    })
    ok(html.includes('class="hero bad"'))
    ok(html.includes('Service unhealthy'))
    ok(html.includes('<div class="glyphline">✕</div>'))
    ok(html.includes('2 of 4 checks failing'))
    ok(html.includes('<b class="r">2</b><span>failing</span>'))
  })
  test('Degraded hero renders amber warn state for healthy with failing checks', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({}),
        checkResult({ status: CheckStatus.Error, required: false }),
      ),
    )
    ok(html.includes('class="hero warn"'))
    ok(html.includes('<div class="glyphline">⚠</div>'))
    ok(html.includes('Operational with issues'))
    ok(html.includes('1 of 2 checks failing'))
    ok(html.includes('<b class="y">1</b><span>failing</span>'))
    ok(!html.includes('class="hero ok"'))
    ok(!html.includes('class="hero bad"'))
  })
  test('Panel renders exact counts; failing counts both Error and Timeout', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({}),
        checkResult({ status: CheckStatus.Error }),
        checkResult({ status: CheckStatus.Timeout }),
      ),
    )
    ok(html.includes('<b class="g">1</b><span>passing</span>'))
    ok(html.includes('<b class="y">2</b><span>failing</span>'))
  })
  test('Panel slowest cell is the max latency', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ latency: 12 }),
        checkResult({ latency: 230 }),
        checkResult({ latency: 48 }),
      ),
    )
    ok(html.includes('<b class="n">230 ms</b><span>slowest</span>'))
  })
  test('Panel slowest cell reads red when unhealthy', () => {
    const html = serializeHtml.result({
      status: Status.Unhealthy,
      appName: 'app',
      checks: [
        checkResult({ status: CheckStatus.Error, required: true, latency: 90 }),
      ],
    })
    ok(html.includes('<b class="r">90 ms</b><span>slowest</span>'))
  })
  test('Empty checks render hero and panel zeros without throwing', () => {
    const html = serializeHtml.result(resultWith())
    ok(html.includes('0 checks · all passing'))
    ok(html.includes('<b class="n">0</b><span>passing</span>'))
    ok(html.includes('<b class="n">0</b><span>failing</span>'))
    ok(html.includes('<b class="n">0 ms</b><span>slowest</span>'))
    ok(!html.includes('-Infinity'))
    ok(!html.includes('NaN'))
  })
  test('Error row is tinted and marked', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error })),
    )
    ok(html.includes('class="row fail"'))
    ok(html.includes('class="mark bad"'))
    ok(html.includes('✕'))
  })
  test('Timeout row is tinted and marked', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Timeout })),
    )
    ok(html.includes('class="row tout"'))
    ok(html.includes('class="mark to"'))
    ok(html.includes('⏱'))
  })
  test('Masked Error reason shows Check failed with a [MASKED] bubble', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: MASKED })),
    )
    ok(
      html.includes(
        '<span class="u tip" data-tip="[MASKED]">Check failed</span>',
      ),
    )
    ok(!html.includes('&lt;masked&gt;'))
    ok(!html.includes('<masked>'))
  })
  test('Unmasked Error reason clips inline and carries the full output bubble', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ status: CheckStatus.Error, output: 'boom <b>' }),
      ),
    )
    ok(html.includes('data-tip="boom &lt;b&gt;"'))
    ok(html.includes('<span class="clip">boom &lt;b&gt;</span>'))
    ok(!html.includes('<b>'))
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
  test('Empty-output Error reason is plain Check failed without a bubble', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Error, output: undefined })),
    )
    ok(html.includes('<div class="reason">Check failed</div>'))
    ok(!html.includes('data-tip="'))
    ok(!html.includes('class="u'))
    ok(!html.includes('class="clip'))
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
  test('Timeout reason is generated from latency, not output', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({
          status: CheckStatus.Timeout,
          latency: 5000,
          output: 'irrelevant',
        }),
      ),
    )
    ok(html.includes('<div class="reason to">timed out after 5000 ms</div>'))
    ok(!html.includes('irrelevant'))
  })
  test('Timeout reason falls back to plain text without a finite latency', () => {
    const html = serializeHtml.result(
      resultWith(checkResult({ status: CheckStatus.Timeout, latency: NaN })),
    )
    ok(html.includes('<div class="reason to">timed out</div>'))
  })
  test('Ok rows render no reason line', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(!html.includes('class="reason'))
  })
  test('Status marks carry no tooltip', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ status: CheckStatus.Ok }),
        checkResult({ status: CheckStatus.Error }),
        checkResult({ status: CheckStatus.Timeout }),
      ),
    )
    ok(!html.includes('title='))
  })
  test('Latency tier follows latency status', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ latencyStatus: LatencyStatus.Low, latency: 5 }),
        checkResult({ latencyStatus: LatencyStatus.Medium, latency: 200 }),
        checkResult({ latencyStatus: LatencyStatus.High, latency: 900 }),
      ),
    )
    ok(html.includes('<div class="lat fast">5 ms<small>low</small></div>'))
    ok(html.includes('<div class="lat mid">200 ms<small>medium</small></div>'))
    ok(html.includes('<div class="lat slow">900 ms<small>high</small></div>'))
  })
  test('Kind tag follows the required flag', () => {
    const html = serializeHtml.result(
      resultWith(
        checkResult({ id: 'a', required: true }),
        checkResult({ id: 'b', required: false }),
      ),
    )
    ok(html.includes('<span class="kind">Required</span>'))
    ok(html.includes('<span class="kind">Optional</span>'))
  })
  test('Eyebrow always renders, defaulting to the app name', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(html.includes('<div class="svc">app</div>'))
  })
  test('Eyebrow shows appName · envName when env is set', () => {
    const html = serializeHtml.result(
      resultOf(
        { appName: 'checkout-api', envName: 'production' },
        checkResult({}),
      ),
    )
    ok(html.includes('<div class="svc">checkout-api · production</div>'))
  })
  test('Eyebrow omits the env separator when env is unset', () => {
    const html = serializeHtml.result(
      resultOf({ appName: 'checkout-api' }, checkResult({})),
    )
    ok(html.includes('<div class="svc">checkout-api</div>'))
  })
  test('Footer carries the automatic node-healthz version', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(html.includes(`<span>node-healthz · v${libVersion}</span>`))
  })
  test('Footer build tag renders only when buildVer is set', () => {
    const withSha = serializeHtml.result(
      resultOf({ buildVer: '8f3c1a2' }, checkResult({})),
    )
    ok(withSha.includes('<span class="right">build 8f3c1a2</span>'))
    const withoutSha = serializeHtml.result(resultWith(checkResult({})))
    ok(!withoutSha.includes('class="right"'))
  })
  test('Identity values are HTML-escaped', () => {
    const html = serializeHtml.result(
      resultOf(
        { appName: '<script>', envName: '"x', buildVer: '<b>' },
        checkResult({}),
      ),
    )
    ok(!html.includes('<script>'))
    ok(!html.includes('<b>'))
    ok(html.includes('&lt;script&gt;'))
    ok(html.includes('&quot;x'))
    ok(html.includes('build &lt;b&gt;'))
  })
  test('Identity CSS rules are present verbatim', () => {
    const html = serializeHtml.result(resultWith(checkResult({})))
    ok(
      html.includes(
        '.hero .svc{position:relative;font-size:.64rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.82;margin-bottom:.7rem}',
      ),
    )
    ok(
      html.includes(
        '.foot .right{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.66rem;letter-spacing:.03em}',
      ),
    )
  })
  test('Errors read Name [code]: message, causes only in the bubble', () => {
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
        'Error [ECONNREFUSED]: connect ECONNREFUSED 10.0.0.12:5432',
      ),
    )
    ok(html.includes('Caused by: Error: inner'))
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
})
