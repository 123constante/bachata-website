# Fix round: ev-b3 V2 video sheet

Size: 5 files, 200 lines. PR #3150, branch `claude/ev-b3-v2` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3-v2 claude/review-3150-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3150-r1:docs/review/3150-r1.md`. Original brief and frames: `git show origin/brief/ev-b3-v2:docs/briefs/ev-b3-v2.md` and `...ev-b3-v2-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/VideoSheet.tsx`, `v2/copyVideo.ts`, `v2/NightVideo.tsx`, `v2/EveryBody.tsx`, `v2/__tests__/videoSheet.test.tsx`.
1. Findings 1 and 2: `…` and `⬆` escapes; no unused exports; use `linkProblem('video', ...)` from `shared/linkRules.ts` if it says the same words as the frames, else keep your own unexported.
2. Finding 3: the Every tab Video chip opens `VideoSheet` with `mode="usual"` (flag-on shell only).
3. Finding 4, decided: the frozen mockup wins. From the night page of a weekly event the video saves to the usual gallery and the line reads "Same every week."; after Add or upload the sheet closes, the page shows "Video is on every date." and the chip reads "✓ Video" in the done style (frame `ev-v-video-added`). Removed: show the removed state as in the frames.
   Two exceptions, keep today's per-date write and "This changes {date} only.": the date already has its own gallery override (a usual save would not show there). For a one-off event show no scope line.
4. Finding 5: `marginTop: 10` on "Remove video" (inline style, the css file is not in your list).
5. A test for each, failing on the unfixed code first.
Flag off keeps today's DOM and words exactly. A typed link is never lost. A failed save shows its error.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.

Design: owner-approved frozen mockup `night-timeline.html`; frames in `docs/briefs/ev-b3-v2-frames.md` on `brief/ev-b3-v2`.
