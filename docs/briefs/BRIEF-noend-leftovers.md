# Brief: fix(organiser): no-end party reads "till late", smaller cancel batch (P666, P661)
Brief-version: 2
Branch: claude/noend-leftovers
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, about 15 lines plus tests
Design: none (small bug fix, no new screen)

## Goal
A party saved with no end time never reads "22:00-" or "No time yet", and a bulk date cancel stays well inside the server time limit.

## What main lacks
- extends: in EveryBody.tsx the About sheet facts print "Party 22:00-" for a session with a start and no end; print "Party 22:00" (start alone), and no stray "-" when both are empty -- grep: facts={{
- extends: AddDateForm.tsx shows "No time yet" for a session with a start and no end; show the start followed by "till late" (same wording the editor already uses). Both empty still reads "No time yet" -- grep: No time yet
- extends: editorModel.ts GROUP_MAX.cancel 100 is estimated at 6 s of the 8 s limit; lower it to 60 -- grep: cancel: 60

## Files
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/v2/editorModel.ts
- the existing tests of those three files

## What to build
1. Fix the two strings. Check every other AboutSheet facts caller in the same folder for the same "start-end" join; if another file has it, fix it too and say so.
2. Lower the cancel cap; update any test that asserts 100.
3. One test per behaviour that fails on main.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, supabase/**, migrations, workflows, scripts/**, .env*, validateTree / timesProblem rules (which times are required does not change).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because organiser screens require sign-in, unchanged
- No signal: n/a because no new fetch; a failed save keeps its current message
- Reload or Back: n/a because no state is added
- Second save: n/a because save calls are unchanged apart from batch size; existing group-save tests must stay green
- Account type: n/a because unchanged
- Off or not loaded: n/a because no switch and no new data

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
