# Brief: Courses website screens, fix round 1 (review of PR #3762 at e58b89268)

Brief-version: 2
Branch: claude/courses-screens
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continue the existing branch and PR #3762.
Size: 10 files, 250 lines of hand-written change (tests not counted)
Design: unchanged, prototype/courses on branch draw/courses-a (commit 82aa8e507)

## Goal
The review findings below are fixed. Keep the approved words and look.

## What main lacks
- changes: the cancel sheet shows nothing while the extra-class check loads -- grep: Checking the extra class

## What to build
1. HIGH. `src/modules/organiser/p3/v2/EveryBody.tsx` around line 280, "Cancel the event": on a course (`s.format === 'course'`) every per-class cancel must send `extra: false`. Without it the server (admin migration 20270328100340) adds a new class after the last date for each cancel, so the course stays on sale. Do the same for the undo near line 335, which cancels again, and for the undo of the "Which events?" bring-back near line 344. `cancelCommand` is in `src/modules/organiser/shared/seriesCommands.ts`. A single-class cancel in the cancel sheet keeps today's behaviour. Test the payload. Other events send no `extra`.
2. `CancelNight.tsx`: while the extra-class check is pending, show "Checking the extra class..." and do not let Cancel be tapped. If the query is paused (no signal) or failed, show the existing could-not-check line and do not block Cancel. Set `networkMode` so a paused query is not left silent.
3. `EditorV2.tsx` around lines 269-273: after bringing a class back, show the server's `extra_class.message` with the "back on" message when the server sends one.
4. `app/routes/classes.tsx` around line 31 and `src/pages/Classes.tsx` around line 38: a failed server read of courses starting soon must give `undefined`, not `[]`, so the browser asks again.
5. Tests: the cancel sheet extra-class line (loading, shown, failed, offline), the starting-soon block, and `.ics` `STATUS:CANCELLED`.
6. Update the PR body lines that these fixes change.

## Do NOT touch
`supabase/**`, `.github/**`, `.env*`, the admin repo.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: cancel and bring back stay refused as today
- No signal: the sheet says it could not check; the picked reason stays
- Reload or Back: the sheet reopens and checks again
- Second save: double tap sends one cancel; "Cancel the event" adds no replacement classes
- Account type: organiser of the event only, as today
- Off or not loaded: missing starting-soon RPC or search course field leaves the page as before

## Done when
One push; all unit shards, types and lint green in your sandbox; last commit subject ends with the [worker-done ...] marker. Never merge or approve.

## Files
src/modules/organiser/p3/v2/CancelNight.tsx
src/modules/organiser/p3/v2/EditorV2.tsx
src/modules/organiser/p3/v2/EveryBody.tsx
src/modules/organiser/shared/seriesCommands.ts
app/routes/classes.tsx
src/pages/Classes.tsx
new or updated tests beside them
