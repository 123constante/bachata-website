# Brief: Warn before Change the day: show which dates change before saving
Brief-version: 2
Branch: claude/day-change-preview
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 9 files, 350 lines
Design: spec below; lines, tones and states copy the live preview in p3/screens/RepeatSheet.tsx. No new mockup, no switch (undo = revert).

## Goal
When an organiser changes the weekly day or last date of a running class, show how many coming nights are added, removed, cancelled and kept BEFORE anything is saved. Today the live v2 sheets save with no warning.

## What main lacks
- no dry-run preview of dates added, removed, cancelled on the live Repeats and End sheets -- grep: useRepeatDryRun

## Files
- src/modules/organiser/p3/v2/RepeatSheetV2.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/useEventStatus.tsx
- src/modules/organiser/p3/v2/StatusSheets.tsx
- src/modules/organiser/p3/v2/copy.ts
- src/modules/organiser/p3/v2/__tests__/everyRepeats.test.tsx
- src/modules/organiser/p3/v2/__tests__/eventStatusSheets.test.tsx
- src/modules/organiser/p3/v2/useRepeatDryRun.tsx (new)

## What to build
1. One builder for the set_recurrence command (from dayChangeCommand + end, as saveRepeat does now). saveRepeat, endDo and the preview all use it. The preview adds dry_run exactly as previewCommand in src/modules/organiser/p3/model/repeat.ts does, and runs through previewRepeat in src/modules/organiser/p3/data/repeat.ts.
2. New file v2/useRepeatDryRun.tsx: hook + lines component. Reuse from src/modules/organiser/p3/screens/RepeatSheet.tsx and model/repeat.ts: parsePreview, previewLines, previewFailure, REPEAT_COPY (checking, retry), 350 ms delay, answers keyed by day+end+retry count so an older answer is never shown, and the setup-gate hold (a refused dry run logs a failed change: do not send a dry run the gate would refuse; keep that sheet's behaviour). Show the lines only, never the list of next dates, never anything about email.
3. Repeats sheet (RepeatSheetV2.tsx), BOTH looks (flags.organiserMatchEventPage on and off): when day or last date differs from the saved one and the input is valid, show the lines above the button. Button off while checking and after a failed check; "Check again" retries. Nothing changed = no preview, button closes as now. Remove the "Change repeat?" step, lostFor, LostNight and the copy that becomes unused (copy.ts "They will be removed" is false: nights with own changes are kept).
4. End, BOTH looks (EndSheet in EventStatusSheets.tsx fed by useEventStatus.tsx, and StatusSheet to="Ended" in StatusSheets.tsx): same preview only when endDo would save a new last date on a weekly run (last >= first coming night, right weekday, not past, differs from the saved end). The path that ends the run now (no last date, or before the next night) and one-off events are unchanged.
5. Courses, monthly, ended and non-repeating events keep today's refusal line and get no preview.
6. Picked day and date are never cleared by any error. Fits 390x844, nothing spills sideways at 320.
7. Tests (answers made up): each situation below; zero, one and many (over 100) nights; booked nights line; a slow answer for an earlier day is ignored; the button is off while checking and after failure; the saved command equals the previewed one without dry_run; flag on and off.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: not reachable (signed-in organiser console); a lapsed session makes the check fail, so the error line shows and the button stays off.
- No signal: the check fails, offline line + Check again, button off, picked day and date stay.
- Reload or Back: nothing is saved; reopening shows the saved day and last date.
- Second save: button off while saving as today; the preview writes nothing (dry run rolls back); saving the same values sends nothing.
- Account type: owner and co-manager as today; anyone the server refuses sees its refusal line, button off.
- Off or not loaded: both looks of the flag work; while the check runs "Checking which dates change…" and the button is off.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
