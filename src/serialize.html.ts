import {
  CheckResult,
  CheckStatus,
  LatencyStatus,
  MASKED,
  Result,
  Status,
} from './healthz'
import { outputText } from './output'
import { libVersion } from './version'

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// One inline <style>, no JS, no external URLs: the page must render under
// a `default-src 'self'` CSP.
const style = `*{box-sizing:border-box}
:root{--bg:#fff;--fg:#0A0A0F;--fg2:#6B6B74;--muted:#A6A6AE;--line:#E6E6E1;--bad:#E0115F;--slow:#C26A00;--tip-bg:#0C0E26;--tip-fg:#E7E8F6;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#0C0E26;--fg:#E7E8F6;--fg2:#9396B8;--muted:#5C5F88;--line:#1D2147;--bad:#FF4FA3;--slow:#FFB547;--tip-bg:#E7E8F6;--tip-fg:#0C0E26}}
body{margin:0;padding:48px 24px 32px;background:var(--bg);color:var(--fg);font:14px/1.5 "Hanken Grotesk",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:460px;margin:0 auto}
.head{display:flex;align-items:center;gap:14px;margin-bottom:28px}
.head .state{flex:none;width:48px;height:48px;display:block}
h1{margin:0;font-size:18px;line-height:1.25;font-weight:600;letter-spacing:-.015em}
.sum{font-size:13px;color:var(--fg2);font-variant-numeric:tabular-nums}
.row{display:flex;align-items:baseline;gap:10px;padding:6px 0}
.meta{flex:1;min-width:0}
.name{font-weight:500}
.opt{margin-left:6px;font-size:12px;color:var(--muted)}
.row.bad .name{color:var(--bad)}
.g{width:12px;height:12px;margin-right:6px;vertical-align:-1px}
.why{font:12px/1.45 "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--fg2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.why b{font:600 12px/1 "Hanken Grotesk",ui-sans-serif,system-ui,sans-serif;color:var(--bad);margin-right:4px}
.tip{position:relative;cursor:help;display:inline-block;max-width:calc(100% - 52px);vertical-align:bottom}
.tip span{display:block;overflow:hidden;text-overflow:ellipsis;text-decoration:underline dotted;text-underline-offset:3px}
.tip:hover::after{content:attr(data-tip);position:absolute;left:0;top:calc(100% + 6px);z-index:10;width:300px;max-width:70vw;font:12px/1.5 "JetBrains Mono",ui-monospace,Menlo,monospace;color:var(--tip-fg);background:var(--tip-bg);border-radius:6px;padding:8px 10px;white-space:pre-wrap;word-break:break-word}
.lat{flex:none;font:12.5px/1 "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--fg2);font-variant-numeric:tabular-nums}
.lat.medium,.lat.high{color:var(--slow)}
.tier{font:11px/1 "Hanken Grotesk",ui-sans-serif,system-ui,sans-serif;margin-right:6px;color:var(--muted)}
footer{margin-top:28px;font-size:11.5px;color:var(--muted)}`

type State = 'ok' | 'warn' | 'bad'

const icons: Record<State, string> = {
  ok: '<svg class="state" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="25.6" cy="25.4" r="19.5" fill="#CDD0DE"/><circle cx="24" cy="24" r="19.5" fill="#F7F7F9"/><circle cx="24" cy="24" r="16.2" fill="none" stroke="#E3E3EC" stroke-width=".7"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 24.5l5 5 10-11" stroke="#3E3FC4" stroke-width="5.6" transform="translate(.5 .6)"/><path d="M16.5 24.5l5 5 10-11" stroke="#5656EC" stroke-width="5.2"/></g></svg>',
  warn: '<svg class="state" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><polygon points="24,7 41.5,38 6.5,38" transform="translate(1.6 1.4)" fill="#CDD0DE" stroke="#CDD0DE" stroke-width="7" stroke-linejoin="round"/><polygon points="24,7 41.5,38 6.5,38" fill="#F7F7F9" stroke="#F7F7F9" stroke-width="7" stroke-linejoin="round"/><g stroke-linecap="round"><path d="M24 17.5v9" stroke="#3E3FC4" stroke-width="5.2" transform="translate(.5 .6)"/><path d="M24 17.5v9" stroke="#5656EC" stroke-width="4.8"/></g><circle cx="24.5" cy="34.1" r="2.7" fill="#3E3FC4"/><circle cx="24" cy="33.5" r="2.6" fill="#5656EC"/></svg>',
  bad: '<svg class="state" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="25.6" cy="25.4" r="19.5" fill="#CDD0DE"/><circle cx="24" cy="24" r="19.5" fill="#F7F7F9"/><circle cx="24" cy="24" r="16.2" fill="none" stroke="#E3E3EC" stroke-width=".7"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 18l12 12M30 18L18 30" stroke="#3E3FC4" stroke-width="5.6" transform="translate(.5 .6)"/><path d="M18 18l12 12M30 18L18 30" stroke="#5656EC" stroke-width="5.2"/></g></svg>',
}

const headlines: Record<State, string> = {
  ok: 'All systems go',
  warn: 'Running, with issues',
  bad: 'Service is down',
}

const glyphs = {
  error:
    '<svg class="g" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3L3 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
  timeout:
    '<svg class="g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.6" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M6 3.6V6l1.7 1.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
}

const ms = (value: number): string => `${value.toLocaleString('en-US')} ms`

const passing = (result: Result): number =>
  result.checks.filter((x) => x.status === CheckStatus.Ok).length

const state = (result: Result): State => {
  if (result.status !== Status.Healthy) return 'bad'
  return passing(result) < result.checks.length ? 'warn' : 'ok'
}

// Literal codes: importing resultStatusCode from ./http would be circular.
// A test pins them to status(result).
const summary = (result: Result, current: State): string => {
  const total = result.checks.length
  if (total === 0) return 'No checks configured'
  const count = `${passing(result)} of ${total} checks passing`
  if (current === 'ok') return count
  return `${count} · HTTP ${current === 'bad' ? 500 : 200}`
}

const head = (result: Result, current: State): string => `  <div class="head">
    ${icons[current]}
    <div><h1>${headlines[current]}</h1><div class="sum">${summary(result, current)}</div></div>
  </div>`

const firstLine = (text: string): string => text.split('\n', 1)[0]

const failed = (output: unknown): string => {
  if (output === MASKED)
    return '<b>Failed</b><span class="tip" data-tip="[MASKED]"><span>output masked</span></span>'
  const text = outputText(output)
  if (text === '') return '<b>Failed</b>'
  return `<b>Failed</b><span class="tip" data-tip="${escapeHtml(text)}"><span>${escapeHtml(firstLine(text))}</span></span>`
}

const why = (x: CheckResult): string => {
  if (x.status === CheckStatus.Error) return failed(x.output)
  if (x.status === CheckStatus.Timeout)
    return Number.isFinite(x.latency)
      ? `<b>Timed out</b>after ${ms(x.latency)}`
      : '<b>Timed out</b>'
  return ''
}

const tiers: Record<LatencyStatus, string> = {
  [LatencyStatus.Low]: 'low',
  [LatencyStatus.Medium]: 'medium',
  [LatencyStatus.High]: 'high',
}

const latency = (x: CheckResult): string => {
  const tier = tiers[x.latencyStatus]
  const label = tier === 'low' ? '' : `<span class="tier">${tier}</span>`
  return `<span class="lat ${tier}">${label}${ms(x.latency)}</span>`
}

const glyph = (status: CheckStatus): string => {
  if (status === CheckStatus.Error) return glyphs.error
  if (status === CheckStatus.Timeout) return glyphs.timeout
  return ''
}

const row = (x: CheckResult): string => {
  const reason = why(x)
  const opt = x.required ? '' : '<span class="opt">optional</span>'
  const detail = reason ? `\n      <div class="why">${reason}</div>` : ''
  return `  <div class="${x.status === CheckStatus.Ok ? 'row' : 'row bad'}">
    <div class="meta"><span class="name">${glyph(x.status)}${escapeHtml(x.id)}</span>${opt}${detail}</div>
    ${latency(x)}
  </div>`
}

const footer = (result: Result): string => {
  const parts = [
    result.appName,
    result.envName,
    result.buildVer && `build ${result.buildVer}`,
  ].filter((x): x is string => Boolean(x))
  parts.push(`node-healthz ${libVersion}`)
  return `  <footer>${escapeHtml(parts.join(' · '))}</footer>`
}

const title = (result: Result, current: State): string =>
  [headlines[current], result.appName]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ')

const page = (result: Result): string => {
  const current = state(result)
  const body = [
    head(result, current),
    ...result.checks.map(row),
    footer(result),
  ]
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title(result, current)}</title>
<style>
${style}
</style>
</head>
<body>
<main>
${body.join('\n')}
</main>
</body>
</html>
`
}

export const serializeHtml = {
  result: page,
}
