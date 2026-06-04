import {
  CheckResult,
  CheckStatus,
  LatencyStatus,
  Result,
  Status,
} from './healthz'

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// Hand-rolled styles replacing Bootstrap utilities; color tokens match
// Bootstrap 5 so the rework is invisible to operators.
const style = `
    body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#212529}
    .page{max-width:720px;margin:3rem auto;padding:0 1rem}
    .health{text-align:center;margin:.5rem 0 1rem;font-size:3em}
    .ok{color:#198754}.bad{color:#dc3545}.muted{color:#6c757d}
    .list{list-style:none;margin:0;padding:0;border:1px solid #dee2e6;border-radius:.375rem}
    .list>li{padding:.5rem 1rem;border-top:1px solid #dee2e6}
    .list>li:first-child{border-top:0}
    .legend{background:#e9ecef;color:#41464b;font-size:.9em;text-align:right;border-radius:.375rem .375rem 0 0}
    .legend span{margin-left:.75rem}
    .row{display:flex;justify-content:space-between;align-items:center}
    .name{font-weight:500}
    .sub{color:#6c757d;font-size:.85em;font-weight:300}
    .pill{display:inline-block;padding:.35em .65em;font-size:.75em;font-weight:700;line-height:1;border-radius:50rem;color:#fff}
    .pill-ok{background:#198754}.pill-warn{background:#ffc107;color:#000}.pill-bad{background:#dc3545}
    svg{vertical-align:-.125em}`

// Glyph path data borrowed from bootstrap-icons 1.11.3 (MIT).
const glyph = {
  ok: 'M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0m-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z',
  error:
    'M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293z',
  timeout:
    'M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M8 3.5a.5.5 0 0 0-1 0V9a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 8.71z',
  reception4:
    'M0 11.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4-3a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4-3a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v8a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4-3a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5z',
  reception2:
    'M0 11.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4-3a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4 5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5m4 0a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5',
  reception1:
    'M0 11.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5zm4 2a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5m4 0a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5m4 0a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5',
}

const svg = (path: string): string =>
  `<svg viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`

const html = (body?: string): string => {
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
${body}
  </body>
  </html>
  `
}

const status = (status: Status) => {
  if (status === Status.Healthy)
    return `<span class="ok">${svg(glyph.ok)}</span>`
  return `<span class="bad">${svg(glyph.error)}</span>`
}

const health = (status: string, services: string[]): string => {
  return `
    <div class="page">
      <div class="health">
      ${status}
      </div>
      <ul class="list">
            <li class="legend">
                <span class="ok">${svg(glyph.ok)}</span> Ok
                <span class="bad">${svg(glyph.error)}</span> Error
                <span class="muted">${svg(glyph.timeout)}</span> Timeout
            </li>
          ${services.join('\n')}
      </ul>
  </div>
  `
}

const service = (
  title: string,
  required: string,
  latency: string,
  serviceStatus: string,
): string => {
  return `<li class="row">
      <div>
        <span class="name">${title}</span>
      <br>
        <span class="sub">${required}</span>
      </div>
      <div>
        ${latency}
        <span>${serviceStatus}</span>
      </div>
  </li>
`
}

const required = (required: boolean): string => {
  return required ? 'Required' : 'Optional'
}

const latency = (latency: LatencyStatus, ms: number): string => {
  if (latency === LatencyStatus.Low)
    return `<span class="pill pill-ok">${ms} ms ${svg(glyph.reception4)}</span>`
  if (latency === LatencyStatus.Medium)
    return `<span class="pill pill-warn">${ms} ms ${svg(glyph.reception2)}</span>`
  return `<span class="pill pill-bad">${ms} ms ${svg(glyph.reception1)}</span>`
}

const serviceStatus = (status: CheckStatus, output: string): string => {
  if (status === CheckStatus.Ok) {
    return `<span class="ok" title="${output}">${svg(glyph.ok)}</span>`
  }
  if (status === CheckStatus.Error) {
    return `<span class="bad" title="${output}">${svg(glyph.error)}</span>`
  }
  return `<span class="muted" title="${output}">${svg(glyph.timeout)}</span>`
}

const services = (checks: CheckResult[]): string[] => {
  return checks.map((x) =>
    service(
      escapeHtml(x.id),
      required(x.required),
      latency(x.latencyStatus, x.latency),
      serviceStatus(x.status, escapeHtml(String(x.output ?? ''))),
    ),
  )
}

const serializeResult = (result: Result) => {
  return html(health(status(result.status), services(result.checks)))
}

export const serializeHtml = {
  result: serializeResult,
}
