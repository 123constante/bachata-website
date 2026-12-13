# ev-b3 S1 fix2: a failed save on the When sheet must be visible

Size: 3 files, 60 lines. PR #3138, branch `claude/ev-b3-s1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3 claude/review-3138-r2 && git merge origin/main`.
Findings: `git show origin/claude/review-3138-r2:docs/review/3138-r2.md` (finding 1 only). Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/WhenSheet.tsx`, `v2/__tests__/when.test.tsx`, plus `v2/nightBody.css` only if it must change.
1. While a session is being edited and there is a `problem`, show it over the session sheet, the same way `NightBody` and `EveryShell` do: `createPortal(<p className="nb-fail" role="alert" data-testid="nb-fail">{problem}</p>, document.body)`. Import `./nightBody.css` in `WhenSheet.tsx` so the class is loaded there.
2. Clear `problem` when the session sheet closes.
3. Test: after a failed save the `nb-fail` line shows outside the sheet and the typed time is kept; closing the session sheet removes the line. Run the new assertions against the unfixed code first and see them fail.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.

Design: no look change. Frozen mockup and frames: `docs/briefs/ev-b3-s1-frames.md` on `brief/ev-b3`; the error line reuses the existing `nb-fail` design.
