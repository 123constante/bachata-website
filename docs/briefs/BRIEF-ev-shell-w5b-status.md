# ev-shell W5b-status: end-sheet date rule nits (review 3094-r1)

Size: 5 files, 400 lines. Flag `organiserMatchEventPage` (off). No new save command.
Never run `gh api`. Paths under `src/modules/organiser/p3/v2`.
Files: `eventStatusModel.ts` (or wherever `nextTwoDates` lives), `EventStatusSheets.tsx`, `__tests__/eventStatusSheets.test.tsx`, one model test. Do NOT touch `NightHub.tsx`, `NightBody.tsx`, `EditorV2.tsx`, `ClassInvites.tsx`.

1. Put the rule in the model: `comingTwoDates(dates, today)` = the soonest two non-cancelled dates >= today. The sheet uses it (no `dayBefore` in the component). Test it, including today being a date.
2. The "two dates" sheet test must assert the labels again, including the case where today is a date (e.g. Wed 9 Dec, Fri 11 Dec).
3. Offer only dates on the series rule weekday (`endDo` refuses any other with an error after the tap). Test that an added non-rule date is never offered.

Done: CI green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
