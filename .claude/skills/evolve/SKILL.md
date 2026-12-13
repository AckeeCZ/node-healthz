---
name: evolve
description: Use when the user wants to brainstorm improvements, push the product or repo further, or find a competitive edge (/evolve [focus]). Spawns ideator teams across product dimensions, judges every idea against ESSENCE.md, returns a defended shortlist with API sketches, and turns accepted ideas into implementable specs.
---

# Evolve — product evolution harness

Occasional, iterative brainstorming runs. Each run walks the product, proposes
defended ideas, and ends with a triage. Accepted ideas become standalone specs.
This skill never implements, never pushes, never creates issues on its own.
Accepted specs are implemented later with the `ship` skill.

Conversation with the user is in their language; all artifacts (ESSENCE.md,
IDEAS.md, specs) are in English — the repo is public.

## Files

- `ESSENCE.md` (next to this file) — product essence: value hierarchy,
  product snapshot, dimensions, competitive landscape. The judging yardstick.
- `IDEAS.md` (next to this file) — ledger of every idea ever judged, with
  status and reason. The cross-run memory.
- `.claude/specs/<slug>.spec.md` — one spec per accepted idea.
- `.claude/mockups/` — HTML galleries of design alternatives (see step 5);
  the chosen design is kept as a canonical `*-final.html` mockup.

## Run

### 1. Load context

Reconcile first, so the ledger and specs match what shipped:

- For each `accepted` or `implemented` row, find its commit (`git log --grep`
  or the hash in the note) and its release with `git tag --contains <hash>`.
- Merged and tagged: ledger status `implemented` with `released in X.Y.Z` in
  the note; spec `Status: implemented (X.Y.Z)`. Merged, not tagged:
  `implemented (unreleased)` in the spec.
- Replaced by a later idea before its design reached a release: ledger
  `superseded`, spec `Status: superseded by <slug> (X.Y.Z)`. Behavior that
  lives on is credited to the replacing idea.
- Folded into another spec, or a `proposed` row that shipped under another
  row: take that row's status and name it in the note.
- A `proposed` row that shipped only in part stays `proposed`; its note says
  what shipped in which version and what is left.
- Read the released CHANGELOG sections too: an entry that no row covers, or
  that partly covers a `proposed` row, gets a note on the matching row.
- Notes name the commit as `<hash>, released in X.Y.Z`.
- Spec statuses outside this vocabulary (`Accepted`, `approved`) get
  normalized.

Tell the user what you changed. Specs are gitignored, so only `IDEAS.md`
edits show up in git.

Read `ESSENCE.md` and `IDEAS.md`. Build two digests:

- **essence** — the full Value hierarchy + Product snapshot + Competitive
  landscape sections (verbatim is fine, it is short).
- **ledger** — the full ideas table from `IDEAS.md`.

### 2. Pick dimensions

Dimensions are defined in `ESSENCE.md` (key + brief). No argument → all of
them (full sweep). With an argument → map it to the closest dimension(s); if
ambiguous, ask. The `market` dimension's ideator must use web search to check
the current competitive landscape. Tip for it: `npmjs.com` blocks fetches
(403) — use the registry API (`registry.npmjs.org/<pkg>`) and downloads API
(`api.npmjs.org/downloads/point/last-week/<pkg>`) via curl, plus WebSearch
for feature comparisons.

### 3. Orchestrate (Workflow)

This skill explicitly authorizes calling the **Workflow** tool. Pass the
digests and selected dimensions via `args` (real JSON, not a string) and run
the script below verbatim, with today's date as `args.today`:

```js
export const meta = {
  name: 'evolve-brainstorm',
  description: 'Ideate, judge, and sketch product improvements for node-healthz',
  phases: [
    { title: 'Ideate', detail: 'one ideator per product dimension' },
    { title: 'Dedup', detail: 'merge near-duplicates, drop ledger-known ideas' },
    { title: 'Judge', detail: '3-lens adversarial panel per idea' },
    { title: 'Sketch', detail: 'decision-ready sketch for top survivors' },
  ],
}

const { dimensions, essence, ledger } = args

const IDEAS = {
  type: 'object',
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'pitch', 'essenceFit', 'effort'],
        properties: {
          title: { type: 'string' },
          pitch: { type: 'string', description: '2-4 sentences: what it is and why it moves the product forward now' },
          essenceFit: { type: 'string', description: 'why this fits the value hierarchy; if it bends zero-deps, the explicit defense' },
          effort: { enum: ['S', 'M', 'L'] },
        },
      },
    },
  },
}

const VERDICT = {
  type: 'object',
  required: ['approve', 'score', 'reason'],
  properties: {
    approve: { type: 'boolean' },
    score: { type: 'number', description: '1-5' },
    reason: { type: 'string', description: 'one or two sentences' },
  },
}

const SKETCH = {
  type: 'object',
  required: ['userApi', 'affectedFiles', 'effort', 'risks'],
  properties: {
    userApi: { type: 'string', description: 'code block showing what the END USER would write' },
    affectedFiles: { type: 'array', items: { type: 'string' } },
    effort: { type: 'string', description: 'e.g. "M — new module + middleware change + docs"' },
    risks: { type: 'string' },
  },
}

phase('Ideate')
const perDim = await parallel(
  dimensions.map((d) => () =>
    agent(
      `You are a product ideator for node-healthz (repo at /workspace). Explore the source, README, and demos as needed.

PRODUCT ESSENCE (your yardstick):
${essence}

IDEA LEDGER (do NOT re-propose anything listed; a rejected idea may return ONLY if you argue what changed):
${ledger}

Your dimension: ${d.key} — ${d.brief}

Propose 3-6 concrete ideas to push the product forward within this dimension. Favor ideas that win on DX. Zero-deps is a strong default: an idea adding a runtime dependency must carry an explicit defense in essenceFit. Return via StructuredOutput.`,
      { label: `ideate:${d.key}`, schema: IDEAS },
    ),
  ),
)
const raw = perDim
  .filter(Boolean)
  .flatMap((r, i) => r.ideas.map((x) => ({ ...x, dimension: dimensions[i].key })))
log(`${raw.length} raw ideas from ${dimensions.length} dimensions`)

phase('Dedup')
const deduped = (
  await agent(
    `Merge near-duplicate ideas (keep the strongest phrasing, note merged variants) and DROP any idea already present in the ledger below unless it explicitly argues changed context. Return the surviving ideas unchanged otherwise, preserving all fields including "dimension".

IDEAS:
${JSON.stringify(raw)}

LEDGER:
${ledger}`,
    {
      label: 'dedup',
      schema: {
        type: 'object',
        required: ['ideas'],
        properties: {
          ideas: {
            type: 'array',
            items: {
              type: 'object',
              required: ['title', 'pitch', 'essenceFit', 'effort', 'dimension'],
              properties: {
                title: { type: 'string' },
                pitch: { type: 'string' },
                essenceFit: { type: 'string' },
                effort: { enum: ['S', 'M', 'L'] },
                dimension: { type: 'string' },
              },
            },
          },
        },
      },
    },
  )
).ideas
log(`${deduped.length}/${raw.length} ideas after dedup`)

phase('Judge')
const LENSES = [
  'user impact & DX — does this make the library noticeably nicer to adopt or operate?',
  'essence fit — value hierarchy compliance; zero-deps bar; does it keep the API small and the core "healthz"?',
  'feasibility & maintenance — implementation cost vs long-term maintenance burden for a small OSS team',
]
const judged = await parallel(
  deduped.map((idea) => () =>
    parallel(
      LENSES.map((lens) => () =>
        agent(
          `You are an adversarial judge on a product panel for node-healthz. Default to rejection if unconvinced — plausible-but-weak ideas must die here.

Lens: ${lens}

PRODUCT ESSENCE:
${essence}

IDEA:
${JSON.stringify(idea)}

Verify claims against the repo at /workspace if needed. Return approve, score (1-5), reason.`,
          { phase: 'Judge', label: `judge:${idea.title.slice(0, 40)}`, schema: VERDICT },
        ),
      ),
    ).then((vs) => {
      const ok = vs.filter(Boolean)
      return {
        ...idea,
        votes: ok,
        approvals: ok.filter((v) => v.approve).length,
        score: ok.length ? ok.reduce((s, v) => s + v.score, 0) / ok.length : 0,
      }
    }),
  ),
)
const survivors = judged
  .filter((x) => x.approvals >= 2)
  .sort((a, b) => b.score - a.score)
const killed = judged
  .filter((x) => x.approvals < 2)
  .map((x) => ({
    title: x.title,
    dimension: x.dimension,
    reason: x.votes.filter((v) => !v.approve).map((v) => v.reason).join(' | '),
  }))
log(`${survivors.length}/${deduped.length} ideas survived the panel`)

phase('Sketch')
const top = survivors.slice(0, 5)
const shortlist = await parallel(
  top.map((idea) => () =>
    agent(
      `Create a decision-ready sketch for this node-healthz idea. Read the relevant source in /workspace/src first so the sketch fits the existing API style (no semicolons, single quotes).

IDEA:
${JSON.stringify({ title: idea.title, pitch: idea.pitch, dimension: idea.dimension })}

Return: userApi (the code an end user would write), affectedFiles, effort, risks.`,
      { phase: 'Sketch', label: `sketch:${idea.title.slice(0, 40)}`, schema: SKETCH },
    ).then((s) => ({ ...idea, sketch: s })),
  ),
)
return { shortlist: shortlist.filter(Boolean), bench: survivors.slice(5), killed }
```

#### Run resilience

Known workflow-runtime failure modes (observed 2026-06-04) and how to handle
them; budget a full sweep at up to ~30 min wall-clock. When a run goes
cleanly, remove the ones that no longer occur:

- **`args` may arrive undefined** in the script (`TypeError: ... 'dimensions.map'`
  at ~0 ms). Fix: edit the persisted script file (path is in the tool result)
  to embed the digests as an inline fallback object, then relaunch via
  `{scriptPath}`.
- **The run can die silently after ~8 min** (timeout), mid-phase. Completed
  agents stay cached, so recover with: `TaskStop` the workflow task →
  relaunch with `{scriptPath, resumeFromRunId}` → repeat until done. A full
  sweep (~95 agents) can take several stop/resume cycles.
- **Task notifications lie.** Premature "completed successfully" notifications
  arrive with stale stats (and once with fabricated result content) while the
  run is still going. The only reliable completion signal is the run state
  file `<session-dir>/workflows/<runId>.json`: `status: "completed"` and a
  non-null `result` (which holds the full return value; the task `.output`
  file is often empty). Progress lives in
  `<session-dir>/subagents/workflows/<runId>/journal.jsonl` — watch its
  mtime/size with a background until-loop; idle ≳150 s with an incomplete
  agent count means the run is dead, not thinking.
- **Partial-kill skew**: judges killed mid-run return null votes, so a
  survivors count computed from a partial run undercounts. Only trust
  shortlist/bench/killed from a `completed` state file.

### 4. Present & triage

Present in the conversation, ranked by score:

- **Shortlist** — per idea: pitch, panel score + one-line vote summary, the
  API sketch, affected files, effort, risks.
- **Bench** — survivors beyond top 5, one line each.
- **Killed** — one line each with the panel's reason (transparency).

Then ask the user to triage the shortlist (accept / reject — with reason — /
defer). Use AskUserQuestion (multiSelect) when it fits, plain conversation
otherwise.

### 5. Explore alternatives (accepted ideas, before specs)

The maintainer decides on things he can *see*, not on descriptions. Before
writing a spec, turn every accepted idea with a concrete shape into 3–4 real
alternatives and show them:

- **Visual ideas** (dashboard, HTML output, README assets): write a
  self-contained HTML gallery to `.claude/mockups/` (how the user opens it is
  not prescribed here). Rules learned the hard way:
  - Show **complete artifacts in context** (whole dashboard, healthy *and*
    unhealthy state), never isolated fragments — fragments judge wrong.
  - Make every alternative genuinely polished and distinct in character
    (e.g. gradient / dark / minimal), not three paddings of the same idea.
    Strohé bootstrap-like drafts get rejected wholesale.
  - Honor the constraints of the future implementation inside the mockup
    itself (single inline `<style>`, system fonts, no JS, no external URLs) —
    otherwise the chosen design can't be built.
  - Never signal state by color alone (WCAG 1.4.1): every state also needs a
    word, icon or shape.
  - Facts shown in the mockup (status codes, headers, labels) match what the
    code does today, or the spec says they change.
  - Iterate coarse→fine: directions first, then variants of the chosen
    direction. Expect cross-breeding ("hero from A, rows from C") — keep
    sections composable and label them so the user can name a combination.
  - Overwrite the same gallery file between rounds; the user just re-opens it.
- **API ideas**: alternatives are code blocks in the conversation (2–3
  call-shape variants a user would write), same coarse→fine loop.

Distill the winner into a canonical `*-final.html` mockup (or a final code
sample) — it becomes the design source of truth the spec copies exact values
from, and the ledger row references it.

### 6. Persist

- Append **every judged idea** to the `IDEAS.md` table with today's date:
  accepted / rejected (user's or panel's reason) / `proposed` for deferred
  and bench ideas.
- For each **accepted** idea, spawn one agent to write
  `.claude/specs/<slug>.spec.md` — after its alternatives round (step 5) is
  resolved. The spec must be implementable by someone with zero conversation
  context; when a canonical mockup exists, the spec embeds its exact
  CSS/markup values and references it. Structure:

  ```
  # <Title>
  Status / Date / Source: evolve run
  ## Problem
  ## Goals & Non-goals
  ## User-facing API        — code samples, before/after where relevant
  ## Behavior spec          — edge cases, defaults, errors, timeouts
  ## Implementation outline — affected files, suggested approach
  ## Testing                — what proves it works (node:test, src/*.test.ts)
  ## Docs & changelog       — README sections, CHANGELOG entry
  ## Definition of done     — checklist `ship` verifies: tests, README, assets, CHANGELOG
  ## Open questions
  ```

  Before saving, check every factual claim about current behavior (status
  codes, headers, option names, bundle size) against the source.

- Mention (don't do) that accepted ideas can be promoted to GitHub issues via
  `gh` on request.
- If the triage revealed a durable strategy shift (e.g. a value re-ranked, a
  dimension added), update `ESSENCE.md` and say so.

## Maintenance

When the product changes substantially between runs (new features, new
competitors, changed strategy), refresh the Product snapshot and Competitive
landscape sections of `ESSENCE.md` at the start of the run before ideating.
