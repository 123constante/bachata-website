# ev-b3 F1 fix1: flyer sheet fixes

Size: 5 files, under 400 lines. PR #3135, branch `claude/ev-b3-f1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3 claude/review-3135-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3135-r1:docs/review/3135-r1.md`. Original brief and frames: `git show origin/brief/ev-b3:docs/briefs/ev-b3-f1.md` and `...ev-b3-f1-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/FlyerSheet.tsx`, `v2/NightBody.tsx`, `v2/NightCard.tsx`, `v2/EveryBody.tsx`, `v2/__tests__/flyer.test.tsx`.
1. Finding 1: a tap that changes flyer and gallery is ONE `onSave` run carrying both steps (a caller prop such as `onBoth(flyer, gallery, label)`), never two runs. Test: the second step is not sent with a stale version, and a failed save keeps the old flyer.
2. Finding 2: a video never becomes Main. Promote the first non-video item, else disable with the reason.
3. Finding 3: "Move earlier" is enabled on the first gallery photo (moves it into Main). Video: disabled with reason.
4. Limit is 10 pictures in the new look only (local constant; leave `MAX_GALLERY` alone). Keep "Back to usual" in the new look for a night with its own flyer (same words and handler as today). Nits 7 and 8 as inline styles / code in `FlyerSheet.tsx`.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.
