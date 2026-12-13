---
name: ship
description: Use when the user wants an accepted spec from .claude/specs/ implemented, or says the implementation of one is not finished (/ship [slug...]). Turns each spec into tested, documented, reviewed commits and checks its definition of done before reporting.
---

# Ship a spec

A spec is done when everything it asks for is in the repo, not when the code compiles. The step that gets skipped is docs and assets, so the checklist in Step 1 drives the work and Step 5 proves it.

Specs live in `.claude/specs/<slug>.spec.md` and are gitignored, so editing one never goes into a commit. The `Status:` line is one of `accepted`, `implemented (unreleased)`, `implemented (X.Y.Z)` or `superseded by <slug> (X.Y.Z)`; compare it case-insensitively, since older specs say `Accepted` or `approved`.

## Step 1: Checklist

Without an argument, take every spec whose status is `accepted` or `approved`; if there are none, say so and stop. For each one:

1. Check whether it already shipped: its `IDEAS.md` row, `git log --grep` with the spec's main identifiers (new option, export or UI label), and the CHANGELOG.
   - Shipped, and the user didn't say it is unfinished: set the status to `implemented (<first tag containing the commit>)`, tell the user, and skip the spec.
   - Shipped, and the user says it is unfinished: build the checklist and run Step 5 against the shipped code first. Only the items without evidence get built; their changelog entries go under `[Unreleased]` as `Fixed` or `Changed`. If the audit finds nothing missing, show the evidence and ask the user what they see missing.
2. Read the whole spec and any mockup it references.
3. Write a checklist in a task list, one item per requirement:
   - Behavior spec, Testing, Docs & changelog, and Definition of done when the spec has one;
   - always these two, even if the spec says no docs change: grep `README.md` and `demo/` for every identifier the change touches, and set the `IDEAS.md` row.
4. For each open question, pick the default the spec suggests, or the most conservative one. Record the decision under Open questions in the spec, and update any default there that the code no longer follows. Ask the user only when the choice changes the public API.
5. Check claims about current behavior against the source. If the spec is wrong about today's code, or a later spec changed the same area, tell the user before building on it.

## Step 2: Build, one spec per commit

For each spec, in dependency order:

1. Write the tests from its Testing section first, then the code.
2. Keep the API, names and messages exactly as the spec writes them.
3. Comments only for a reason the code can't show. Never narrate the change.
4. Add the `CHANGELOG.md` entry under `[Unreleased]`. When the spec's suggested wording breaks "Changelog entries" in `CLAUDE.md`, the rules in `CLAUDE.md` win.
5. Run `pnpm build && pnpm test`, then commit with a plain message: the title says what changed, the body says why.

Commit as you go. Splitting a finished diff afterwards means rebuilding intermediate file states by hand.

## Step 3: Docs and assets

- Update every README passage that the Step 1 grep found, not only the sections the spec names. Every code sample must compile against `src/index.ts`.
- If anything under `src/serialize.html.ts` changed, refresh the screenshot with `.claude/skills/demo/screenshot.sh`, then look at the image.
- Run `.claude/skills/demo/smoke.sh`.

## Step 4: Review

1. Diff the work: `git diff <start>..HEAD`.
2. Remove slop: narrating or restating comments, defensive code on trusted paths, `as any`.
3. Give the diff and the spec, but not your own summary, to a fresh review subagent. Ask it for bugs, for anything the spec requires that is missing, and for README or demo text the diff made wrong.
4. Fix confirmed findings in follow-up commits.

## Step 5: Definition of done

1. Go through the Step 1 checklist item by item. Give evidence for each: `file:line`, a test name or command output.
2. An item a later spec or a recorded decision overrode counts as done when you name what overrode it.
3. Any other item without evidence is not done. Go back to Step 2 or 3.
4. If this run made commits, set the spec to `Status: implemented (unreleased)` and its `IDEAS.md` row to `implemented`; the `release` skill later replaces `unreleased` with the version. A spec that needed nothing keeps its version.

## Step 6: Report

Per spec, give:

- a table of checklist items and their evidence,
- the commits,
- the review findings and how they were fixed,
- the decisions taken on open questions.

Never push or release; that is the `release` skill.
