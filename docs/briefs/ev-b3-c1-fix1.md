# Fix round: ev-b3 C1 cancel sheets

Size: 5 files, 200 lines. PR #3151, branch `claude/ev-b3-c1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3-c1 claude/review-3151-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3151-r1:docs/review/3151-r1.md`. Original brief and frames: `git show origin/brief/ev-b3-c1:docs/briefs/ev-b3-c1.md` and `...ev-b3-c1-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/CancelNight.tsx`, `v2/cancelSheets.css`, `v2/NightCancelled.tsx`, `v2/NightBody.tsx`, `v2/__tests__/cancelLook.test.tsx`.
1. Finding 1: no unused exports (knip must be green).
2. Finding 2: `NightCancelled.tsx` passes `oneOff` when the flag is on and `ws.series.format === 'one_off'`, so frames `ev-c-one-why`, `ev-c-one-confirm`, `ev-c-one-confirm-noreason` show. Also pass its `onOpenTickets` (already a prop, currently dropped) to the area as `onSeeBuyers`, so "See buyers" shows when tickets are sold.
3. Findings 3, 4, 5: dark confirm button with 12px top margin; header `min-height` only; a "No reason" pick shows "Cancelled" alone but still sends the label. Match on key `no_reason`.
4. Finding 6: HTML entities or `…` / `“` / `”` escapes, no raw Unicode punctuation.
5. Finding 7: "Back on." sits straight under the date row, above the timeline, as in frame `ev-c-back-on`. It must survive the reload that follows putting the date back.
6. A test for each of 2, 5 and 7 that fails on the unfixed code. Test 2 renders through `NightCancelled`, not the area alone.
Flag off keeps today's DOM and words exactly.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files, the organiser tests pass and `npx knip` reports nothing new. Commit, push, put `[worker-done <ticket>]` in the last commit subject.

Design: owner-approved frozen mockup `night-timeline.html`; frames in `docs/briefs/ev-b3-c1-frames.md` on `brief/ev-b3-c1`.
