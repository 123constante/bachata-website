# ev-b3 S1 fix1: session sheet CSS and When sheet save

Size: 5 files, under 400 lines. PR #3138, branch `claude/ev-b3-s1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3 claude/review-3138-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3138-r1:docs/review/3138-r1.md`. Original brief and frames: `git show origin/brief/ev-b3:docs/briefs/ev-b3-s1.md` and `...ev-b3-s1-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/SessionSheetV2.tsx`, `v2/sessionSheet.css`, `v2/copySession.ts`, `v2/WhenSheet.tsx`, `v2/__tests__/sessionSheet.test.tsx`.
1. Finding 1: the new chip and label rules must beat `look.css` when `organiserLookNight` is on (scope like `eventStatus.css:35`, pressed state at least 0,5,0).
2. Nit 3: type chips use the stored/locked rule, not `row` being set. Nit 4: reuse `V2.session.*` words.
3. `v2/WhenSheet.tsx` `onDone`: an untouched sheet sends no command; a failed save keeps the sheet open with the typed times (same guard as `NightBody.tsx` / `EveryBody.tsx`). Test both. If it needs a caller outside the list, say so in the commit body and do what fits.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.
