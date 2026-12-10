# BRIEF bloat job 1, TYPES slice: delete the dead types copy `src/types/supabase.ts` and the 8 list lines that name it

Size: 9 files, 7460 lines.
Branch: `claude/bloat-job1-types`. ONE PR, ONE pass, removals only (plus two small comment rewords named below). The size is over the normal worker limit on purpose: the owner approved it (tap "Build this: Pro (Recommended)", 2026-12-10, TYPES slice; same route as #2989).
No screen, flow, copy, money or database change, so this work has no design step.

Never run `gh api` in this repo (it waits on a permission prompt for ever). Read this brief with:
`git fetch origin brief/bloat-job1-types && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-types.md`.

## What this is
`src/types/supabase.ts` (7,444 lines) is an old hand-kept copy of the database types. Nothing imports it (checked at origin/main 5214985e3 by 5 independent readers, 1 refuter and 1 critic: no reader by any spelling). It is a leaf: no imports, no `declare global`, no module augmentation. The ONE live types file is `src/integrations/supabase/types.ts`: it stays, untouched. Seven guard scripts and one test name the dead file in an exclude list; those 8 lines go in the same PR.

Every line number below is a CLAIM made at 5214985e3. Re-read each file before you edit it; numbers may have moved.

## Do-not-start check
Run `git grep -n "types/supabase" -- . ':!docs' ':!*.md'`. Expected: exactly the 8 files listed below (9 hits: `check-going-legacy-rpcs.mjs` line 43 and 115 hold the path inside a longer line, line 24 in a comment). Any hit in a file NOT in this brief, or any `import` of the file = STOP: delete nothing, push one empty commit that says what you found (done signal as usual), and report.

## Hard limits
- Do NOT touch `src/integrations/supabase/types.ts`, any `.github/` file, `package.json`, the lockfile, `.github/automation/money-set.json`, any `docs/**` file, any `CLAUDE.md`. The docs that name the old path are history and stay.
- Never run any guard with `--write`, `--update` or `--allow-degraded-write`. Every edit here is by hand.
- No new file. No `.skip`, no `.only`, no weakened assert.
- Use `git rm` for the delete. Edits to existing source files over 2 KB follow the repo's file-write rule (`scripts/safe-edit.py`; the pre-write hook prints the exact command).
- Order matters: the delete comes first, the trims second. Never commit a trim without the delete before it.

## Commit A: the file
`git rm src/types/supabase.ts` (the `src/types` folder goes with it; `git ls-files src/types` must then print nothing).

## Commit B: the 8 trims
1. `scripts/check-going-legacy-rpcs.mjs`: line 43, `EXEMPT` loses `'src/types/supabase.ts'` (the live file stays in the set). Line 115, the self-test row "generated types are exempt" loses `'src/types/supabase.ts'` from its fake file list. Lines 43 and 115 change TOGETHER: one without the other turns the self-test red in the required `integrity` job. Reword the comment at lines 23-24 so it names only `src/integrations/supabase/types.ts`.
2. `scripts/check-no-legacy-program-rpcs.mjs`: remove line 47.
3. `scripts/check-no-legacy-tables.mjs`: remove line 47; reword the comment at line 16 so it names only the live file.
4. `scripts/check-no-social-word.mjs`: remove line 39.
5. `scripts/check-onboarding-write-doors.mjs`: remove line 66.
6. `scripts/check-rpc-typing.mjs`: remove line 53.
7. `scripts/lint-runtime-architecture.mjs`: remove line 9 (line 10, the live file, stays).
8. `src/modules/organiser/p3/events/raffle/__tests__/raffleHardStop.test.ts`: line 10 loses ` && f !== 'src/types/supabase.ts'`; nothing else on that line changes.

## Checks: baseline first
Before the first edit, on `origin/main`, run and save the output of: `npm run typecheck` (error count; never a bare `npx tsc --noEmit`, it is a false green here), `npm run test:unit` (failed count), `npm run lint` (FAIL lines), `npm run build` (and the built CSS and JS sizes), `npm run pre-ship` (FAIL lines; it is red on main today for unrelated reasons).
At your head the PR passes when:
- `npm run typecheck`: the SAME error count as the base.
- `npm run test:unit`: no failed test that the base did not show.
- `npm run lint` and `npm run pre-ship`: no FAIL line that the base did not show.
- `npm run build` passes and the CSS and JS sizes equal the base (Tailwind reads `src` as text; the claim is that nothing changes: measure it).
- These 7 guards PASS by name: `npm run check:going-legacy-rpcs` and its `:self-test`, `npm run check:legacy-program-rpcs`, `npm run check:legacy-tables`, `npm run check:no-social-word`, `npm run check:onboarding-write-doors` and its `:self-test`, `npm run check:rpc-typing`, `npm run lint:architecture`. (If an npm name differs, read `package.json` scripts and use the real name; say which in the handover.) A guard that needs a database secret you do not have: say so under Not verified, do not guess.
A check that is red only after a trim: fix the cause inside that same file, or put that one trim back and say so. Never widen the PR.

## Pushes (keep them few)
Every push that touches `scripts/**` runs a sweep against the live production database (`scripts/ci-live-db-gate.mjs`). So:
1. Make commit A and commit B, run the 7 guards above (seconds), then push BOTH commits together: this is the early checkpoint push. Never push commit B without commit A, and never A alone.
2. Run the long checks in the foreground.
3. Final push: ONE empty commit (`git commit --allow-empty`) whose subject ends with the done signal and whose message BODY is the full PR body text (below). A fix, if one is needed, goes into this same push, not a push of its own.
Two pushes in total when all is green. Never end your turn with a command running in the background.

## PR body (written into the final commit message body; the bot opens the PR, the orchestrator pastes your text)
Follow the headings of `.github/pull_request_template.md`. Include:
- The file deleted, its line count, and the proof (the do-not-start grep result).
- The 8 trims, each with file and line.
- Base and head numbers: typecheck count, unit failed count, lint FAIL lines, pre-ship FAIL lines, build CSS and JS sizes, and the 7 guards by name with PASS or the exact red line.
- `## Verified on real data`: "No data read or written: one file with no importer removed, plus list lines that named it."
- No claim of a phone walk: no screen changes. Under Phone QA write only "No screen changes: removals only".
- An honest "Not verified" list.
- Say: this PR is money class only because the word `tickets` sits in the removed type lines; no money behaviour changes.
- Say: a follow-up PR in the admin repo removes the matching exclusion (`scripts/check-caller-census.mjs:272` and `caller-census.json:11`); until then admin shows one warning line and stays green.
Label: look-only (no visible change).

## Done
`git ls-files src/types` prints nothing; `git grep -n "types/supabase" -- . ':!docs' ':!*.md'` prints nothing; checks equal to or better than the base; two commits plus the empty done commit on `claude/bloat-job1-types` against `main`.
