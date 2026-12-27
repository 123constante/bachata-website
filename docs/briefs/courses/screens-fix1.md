# Brief: Courses website screens, fix round 1 (review of PR #3762 at 384251344)

Brief-version: 2
Branch: claude/courses-screens
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continue the existing branch and PR #3762.
Size: 10 files, 300 lines of hand-written change (tests not counted)
Design: unchanged, prototype/courses on branch draw/courses-a (commit 82aa8e507)

## Goal
CI is green and the three review findings below are fixed. Keep the approved words and look.

## What main lacks
- changes: the cancel sheet shows nothing while the extra-class check loads -- grep: Checking the extra class

## What to build
1. 24 unit tests fail, three causes:
   - `WeeksLadderBlock.test.tsx` and `courseLadderBlocks.test.tsx` expect the old words ("Week 1", "4-week course", "Course finished"). Update them to the approved words the code shows.
   - `classesTwoDoors`, `classesArticle`, `calendarPageCity` tests render `src/pages/Classes.tsx` with no QueryClient. Wrap the renders in a provider.
   - `consistency.matrix.test.tsx` bans short day and month names in organiser code. `CancelNight.tsx` shows "Tue 2 Mar" on purpose (plan S7): add a named exemption like the other approved short dates.
2. `CancelNight.tsx`: while the extra-class check is pending, show "Checking the extra class..." and do not let Cancel be tapped. If the query is paused (no signal) or failed, show the existing could-not-check line. The organiser must see the extra date before cancelling.
3. `EditorV2.tsx` around lines 269-273: after bringing a class back, show the server's `extra_class.message` with "Brought back ..." when the server sends one.
4. `EveryBody.tsx` around line 280, "Cancel the event": the reviewer read that each per-class cancel on a course adds a replacement class unless `extra: false` is sent. Read the server body (bachata-admin migration 20270328100340). If true, send `extra: false` for courses there, with a test. If not true, say so in the PR.
5. Add tests for: course snapshot parsing, the extra-class line, starting-soon when the RPC is missing, the search course line, the signup course id.
6. Fill every "TO FILL" line in the PR body with what you really did.

## Do NOT touch
`supabase/**`, `.github/**`, `.env*`, the admin repo.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: cancel and bring back stay refused as today
- No signal: the sheet says it could not check, Cancel is not tappable, typed reason stays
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
src/modules/event-page/bento/blocks/WeeksLadderBlock.test.tsx
src/modules/event-page/bento/blocks/courseLadderBlocks.test.tsx
the classesTwoDoors, classesArticle, calendarPageCity and consistency.matrix test files
new tests for course parsing, starting-soon, search line and signup
