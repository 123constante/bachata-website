# BRIEF: Inspector PR 2a (report builder + planted-bug canary, tooling only)

Repo: Website. Branch: claude/inspector-pr2a. One PR. No switch (test tooling, no shipped screen).
Size: 3 files, 300 lines max.
Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:docs/briefs/BRIEF-inspector-pr2a.md`. NEVER run `gh api` (hangs in this repo).

## Why
PR 1 (merged, website#2767) added the signed-in walk runner `tests/e2e/inspect/`. Each run appends one JSON line per finding to `test-results/inspect/findings.ndjson`: `{step, stepJson, url, finding:{rule,sig,detail}, screenshot}`. A `note` row has `finding.rule === 'note'` (e.g. `reloadMidSave: 1/3 typed values still in fields after reload`). Today the same finding repeats on every step. PR 2a adds (1) a report builder and (2) a planted-bug canary. The `/inspect` skill itself lives outside the repo and is not in this brief.

## Change
1. `scripts/inspect-report.mjs` (new, plain ESM, no deps). Exports pure functions plus a CLI: `node scripts/inspect-report.mjs <run1.ndjson> [run2.ndjson] [--out report.json]`.
   - `parseRows(text)`: one JSON per line, skip blank lines, throw a clear error naming the line number on bad JSON.
   - `dedupe(rows)`: key = `rule|sig|pathname(url)`. Merge into one finding with `steps: number[]` (sorted, unique), first `screenshot`, first `detail`, `count`.
   - `classify(f)`: returns `{impact, why}`. `impact` is `blocks-sale | confusing | cosmetic`. overflow and `note` rows whose text matches `kept/total` with kept < total (typed input lost) = blocks-sale; dangling-control-ref, disabled-no-reason, axe = confusing; tap-target = confusing; anything else = cosmetic. `why` is one plain sentence saying how it hurts a sale.
   - `build(run1Rows, run2Rows?)`: PROOF RULE. A finding is `confirmed` only if it appears in BOTH runs (same dedupe key); if only one run was given, or it appears in one run only, it is `maybe`. Sort confirmed by impact (blocks-sale first) then count desc, then maybe. Return `{top, confirmed, maybe, notes}`; `top` = first confirmed finding or null.
   - `renderMarkdown(report)`: opens with "Top fix: ..." (or "No confirmed finding"), then confirmed list (impact, rule, url path, steps, screenshot, detail), then a "Maybe" list. No emoji.
2. `tests/client/inspectReport.test.ts` (new, Vitest, imports the .mjs). Cases: dedupe merges the same finding over 5 steps into one with count 5; a finding in run 1 only is `maybe`, in both is `confirmed`; blocks-sale sorts above confusing; the typed-input-lost note classifies blocks-sale and a `3/3` note does not; bad JSON line throws with the line number; empty input gives `top: null`. Run the tests against a deliberately broken `dedupe` first (they must fail) and say so in the PR body.
3. `tests/e2e/inspect/canary.spec.ts` (new, Playwright, offline `page.setContent`, same style as `tests/e2e/live/detectors.spec.ts`). Import `runAllChecks` from `../live/lib/pageChecks`. A planted-BAD page with: a 24px button (tap-target), copy saying 'Tap the Save draft button' with no such control (dangling-control-ref), a disabled button with no reason (disabled-no-reason), light-grey text `#bbb` on white at small size (axe colour contrast), a 600px-wide block (overflow). Assert `runAllChecks` returns at least one finding for EACH of those five rules (list any missing rule in the failure message: a canary miss fails the run). A known-GOOD twin page must return zero findings. Do not edit `detectors.spec.ts`.

## Do NOT touch
`tests/e2e/live/*`, `tests/e2e/inspect/lib/*`, `tests/e2e/inspect/inspect.spec.ts`, `playwright*.config.ts`, any `src/` file, `.github/workflows`, `scripts/check-*.mjs`, `package.json`.

## Rules
Source files over 2 KB via `scripts/safe-edit.py` / `scripts/safe-write.py`. Run `npm run test:unit` for the new file, `npx playwright test --config playwright.inspect.config.ts tests/e2e/inspect/canary.spec.ts` if a browser is available (else say NOT VERIFIED), `npm run lint`, `npm run pre-ship`. If `check:e2e-spec-coverage` goes red for canary.spec.ts, stop and say so (do not edit the check). PR body from `~/.claude/docs/pr-body-template.md` with a "Verified on real data" block and an honest NOT VERIFIED. Do not merge.
