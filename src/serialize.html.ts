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

// Canonical design: A3 Immersive hero × Porcelain rows
// (.claude/mockups/dashboard-final.html). Single inline <style>, no JS,
// no external URLs.
const style = `
    *{box-sizing:border-box}
    body{margin:0;padding:0 1rem;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;background:#e9ecf1;color:#1e293b;-webkit-font-smoothing:antialiased;font-feature-settings:"tnum"}
    .card{max-width:520px;margin:3rem auto;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 1px 2px rgba(2,6,23,.04),0 12px 40px -8px rgba(2,6,23,.14);border:1px solid rgba(2,6,23,.05)}
    .hero{padding:2.2rem 1.6rem 3.6rem;text-align:center;color:#fff;position:relative;overflow:hidden}
    .hero::before{content:"";position:absolute;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.25),transparent 60%);top:-200px;right:-120px}
    .hero.ok{background:linear-gradient(150deg,#10b981 0%,#047857 70%,#065f46 100%)}
    .hero.warn{background:linear-gradient(150deg,#fbbf24 0%,#d97706 70%,#b45309 100%)}
    .hero.bad{background:linear-gradient(150deg,#f43f5e 0%,#be123c 70%,#9f1239 100%)}
    .hero h1{margin:0;font-size:1.55rem;font-weight:800;letter-spacing:-.02em;position:relative}
    .hero .sub{margin-top:.3rem;font-size:.84rem;opacity:.85;font-weight:500;position:relative}
    .glyphline{font-size:2rem;margin-bottom:.6rem;position:relative}
    .hero .svc{position:relative;font-size:.64rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.82;margin-bottom:.7rem}
    .panel{display:flex;margin:-2.4rem 1.1rem .4rem;background:#fff;border-radius:16px;box-shadow:0 10px 30px -10px rgba(2,6,23,.18),0 1px 2px rgba(2,6,23,.05);position:relative;border:1px solid rgba(2,6,23,.04)}
    .panel .cell{flex:1;text-align:center;padding:.85rem .4rem}
    .panel .cell+.cell{border-left:1px solid #f1f5f9}
    .panel b{display:block;font-size:1.2rem;font-weight:800;letter-spacing:-.02em}
    .panel b.g{color:#059669}.panel b.r{color:#e11d48}.panel b.y{color:#d97706}.panel b.n{color:#334155}
    .panel span{font-size:.66rem;text-transform:uppercase;letter-spacing:.12em;color:#94a3b8;font-weight:700}
    .rows{padding:.3rem 0}
    .row{display:flex;align-items:center;gap:1rem;padding:.85rem 1.7rem;border-left:3px solid transparent}
    .row+.row{border-top:1px solid #f4f3f1}
    .mark{flex:none;font-size:.95rem;width:1.2rem;text-align:center}
    .mark.ok{color:#10b981}.mark.bad{color:#e11d48}.mark.to{color:#a3a8b4}
    .meta{flex:1;min-width:0}
    .name{font-weight:600;font-size:.93rem;letter-spacing:-.01em}
    .kind{display:inline-block;margin-left:.55rem;font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#a3a8b4;border:1px solid #e9e8e5;border-radius:4px;padding:.1em .45em;vertical-align:.12em}
    .reason{margin-top:.25rem;font-size:.78rem;font-weight:500;color:#be123c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .reason.to{color:#94a3b8}
    .tip{position:relative;cursor:help}
    .tip:hover::after{content:attr(data-tip);position:absolute;left:0;bottom:calc(100% + .45rem);z-index:10;width:320px;max-width:70vw;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.7rem;font-weight:400;line-height:1.5;color:#fdf2f4;background:#3f1722;border-radius:8px;padding:.55rem .7rem;white-space:pre-wrap;word-break:break-word;box-shadow:0 8px 24px -6px rgba(2,6,23,.35)}
    .tip:hover::before{content:"";position:absolute;left:1rem;bottom:calc(100% - .05rem);border:.45rem solid transparent;border-top-color:#3f1722;z-index:10}
    .reason.full{overflow:visible;white-space:normal}
    .reason.full .clip{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-bottom:1px dashed #d4a5ae}
    .reason .u{display:inline-block;border-bottom:1px dashed #d4a5ae}
    .lat{flex:none;text-align:right;font-size:.85rem;font-weight:600;font-variant-numeric:tabular-nums;color:#57534e}
    .lat small{display:block;font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase}
    .lat.fast small{color:#10b981}.lat.mid small{color:#d97706}.lat.slow small{color:#e11d48}
    .row.fail{border-left-color:#e11d48;background:#fffbfb}
    .row.tout{border-left-color:#d6d3d1;background:#fcfcfb}
    .foot{padding:.75rem 1.7rem .9rem;border-top:1px solid #f4f3f1;font-size:.7rem;color:#cbd5e1;font-weight:500;display:flex;justify-content:space-between}
    .foot .right{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.66rem;letter-spacing:.03em}`

const html = (body: string): string => {
  return `<!DOCTYPE html>
  <html lang="en">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Service Status</title>
      <style>${style}
      </style>
  </head>
  <body>
    <div class="card">
${body}
    </div>
  </body>
  </html>
  `
}

const hero = (result: Result): string => {
  const healthy = result.status === Status.Healthy
  const total = result.checks.length
  const passing = result.checks.filter(
    (x) => x.status === CheckStatus.Ok,
  ).length
  const failing = total - passing
  const degraded = healthy && failing > 0
  const slowest = total ? Math.max(...result.checks.map((x) => x.latency)) : 0
  const sub =
    failing === 0
      ? `${total} checks · all passing`
      : `${failing} of ${total} checks failing`
  const tone = !healthy ? 'bad' : degraded ? 'warn' : 'ok'
  const glyph = !healthy ? '✕' : degraded ? '⚠' : '✓'
  const headline = !healthy
    ? 'Service unhealthy'
    : degraded
      ? 'Operational with issues'
      : 'All systems operational'
  const svc =
    escapeHtml(result.appName) +
    (result.envName ? ` · ${escapeHtml(result.envName)}` : '')
  return `      <div class="hero ${tone}">
        <div class="svc">${svc}</div>
        <div class="glyphline">${glyph}</div>
        <h1>${headline}</h1>
        <div class="sub">${sub}</div>
      </div>
      <div class="panel">
        <div class="cell"><b class="${passing > 0 ? 'g' : 'n'}">${passing}</b><span>passing</span></div>
        <div class="cell"><b class="${failing > 0 ? (degraded ? 'y' : 'r') : 'n'}">${failing}</b><span>failing</span></div>
        <div class="cell"><b class="${healthy ? 'n' : 'r'}">${slowest} ms</b><span>slowest</span></div>
      </div>`
}

const rowClass = (status: CheckStatus): string => {
  if (status === CheckStatus.Error) return 'row fail'
  if (status === CheckStatus.Timeout) return 'row tout'
  return 'row'
}

const mark = (status: CheckStatus): string => {
  if (status === CheckStatus.Error)
    return '<span class="mark bad" aria-hidden="true">✕</span>'
  if (status === CheckStatus.Timeout)
    return '<span class="mark to" aria-hidden="true">⏱</span>'
  return '<span class="mark ok" aria-hidden="true">✓</span>'
}

const errorReason = (output: string): string => {
  if (output === '')
    return `
          <div class="reason">Check failed</div>`
  if (output === MASKED)
    return `
          <div class="reason full"><span class="u tip" data-tip="[MASKED]">Check failed</span></div>`
  const escaped = escapeHtml(output)
  return `
          <div class="reason full tip" data-tip="${escaped}"><span class="clip">${escaped}</span></div>`
}

const reason = (x: CheckResult): string => {
  if (x.status === CheckStatus.Error)
    return errorReason(outputText(x.output))
  if (x.status === CheckStatus.Timeout) {
    const text = Number.isFinite(x.latency)
      ? `timed out after ${x.latency} ms`
      : 'timed out'
    return `
          <div class="reason to">${text}</div>`
  }
  return ''
}

const latency = (status: LatencyStatus, ms: number): string => {
  if (status === LatencyStatus.Low)
    return `<div class="lat fast">${ms} ms<small>low</small></div>`
  if (status === LatencyStatus.Medium)
    return `<div class="lat mid">${ms} ms<small>medium</small></div>`
  return `<div class="lat slow">${ms} ms<small>high</small></div>`
}

const row = (x: CheckResult): string => {
  return `<div class="${rowClass(x.status)}">
        ${mark(x.status)}
        <div class="meta">
          <span class="name">${escapeHtml(x.id)}</span><span class="kind">${x.required ? 'Required' : 'Optional'}</span>${reason(x)}
        </div>
        ${latency(x.latencyStatus, x.latency)}
      </div>`
}

const rows = (checks: CheckResult[]): string => {
  return `      <div class="rows">
        ${checks.map(row).join('\n        ')}
      </div>`
}

const foot = (result: Result): string => {
  const build = result.buildVer
    ? `<span class="right">build ${escapeHtml(result.buildVer)}</span>`
    : ''
  return `      <div class="foot"><span>node-healthz · v${libVersion}</span>${build}</div>`
}

const serializeResult = (result: Result) => {
  return html([hero(result), rows(result.checks), foot(result)].join('\n'))
}

export const serializeHtml = {
  result: serializeResult,
}
