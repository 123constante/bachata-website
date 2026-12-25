# Brief: Calendar month step cannot skip a month on the 29th to 31st (P673)
Brief-version: 2
Branch: claude/bugfix-festival-calendar-dates
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, 150 lines
Design: none (no screen change) - bug fix only; layout, classes and copy stay exactly as they are

## Goal
The calendar's next and prev month buttons skip a month on the 29th to 31st (Classes and Parties pages): `navigateMonth` calls `setMonth(getMonth() + 1)` on a date that keeps today's day number, so 31 January plus one month lands in March. Use `addMonths` from date-fns (already a dependency) and pin it with a test that taps the real buttons. Owner clicks 2026-12-24: "Fix 1-4 incl. calendar", then "Pro" after the critique. The festival and link bugs from the same hunt are in PR #3625 (another job); do not touch them.

## What main lacks
- Calendar month step that cannot skip a month -- grep: addMonths(prev

## Files
- src/components/EventCalendar.tsx
- src/components/__tests__/EventCalendarMonthStep.test.tsx (new)

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) every `setMonth(` in `src/components/EventCalendar.tsx`;
(b) everything that reads `currentDate` there (the month window about lines 125-135, the header label, the selected day) and whether it uses the day-of-month;
(c) every other `setMonth(` in `src` outside tests, with one line each on whether it can skip a month the same way.
Coverage: every row of the inventory is either fixed by this PR or listed under "Not changed" with a reason. Rows from (c) outside Files are not edited: list them at the top of the PR body as follow-ups.

## What to build
Test FIRST. 1. `EventCalendarMonthStep.test.tsx` (new): render the real `EventCalendar` (do NOT mock it; mock the data hook `useCalendarEvents`, the city hook and whatever else it needs, copy the style of the other tests in that folder) with a fixed clock, and tap the real "Next month" and "Previous month" buttons, asserting the month title. Cases:
- 31 January 2026, Next: "February 2026" (this one must FAIL on the unfixed code; paste that output in the PR body).
- 31 January 2028, Next: "February 2028" (leap year).
- 31 December 2026, Next: "January 2027"; then Previous: "December 2026".
- 31 January 2026, Next twice then Previous once: "February 2026" (steps back to the month just before).
- On the current month "Previous month" is disabled; after Next it is enabled.
- Day-sheet route (clock 15 January 2026): mock events on 30 January, tap that day (days without events are not tappable), tap the sheet's next-day arrow to 31 January, close, tap Next: "February 2026". Must FAIL on the unfixed code.
- Same route backwards: reach 31 March through the sheet (event on 30 March), close, tap Previous: "February 2026".
2. `src/components/EventCalendar.tsx`: in `navigateMonth` (about lines 149-156) use `addMonths(prev, direction === 'next' ? 1 : -1)` from 'date-fns'. THIS IS THE ONLY EDIT ALLOWED IN THIS FILE: one import line and the body of that one function. No layout, class, density or text change (the owner's click covers the logic fix only). No new helper file. If anything else reads the day-of-month of `currentDate`, stop and say so in the PR body instead of changing it.
CI must stay green including the bundle budgets.

## Do NOT touch
calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, src/lib/londonDate.ts, src/lib/festivalsList.ts, src/lib/festivalCountdown.ts, src/pages/**, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. EventCalendar.tsx: only the edit in step 2.
Never run `gh api`. Read this brief with `git fetch origin brief/bugfix-festival-calendar-dates && git show FETCH_HEAD:docs/briefs/bugfix-festival-calendar-dates.md`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same calendar as signed in; the pages are public and the fix does not read the session.
- No signal: n/a because no fetch, cache or error path changes; the existing offline states stay.
- Reload or Back: the calendar opens on the current month again, as today.
- Second save: n/a because nothing here saves.
- Account type: n/a because the result is the same for every account type.
- Off or not loaded: n/a because the step is pure date maths and runs before any data loads.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Shapes: none to survey (no data read changes); say so in the block.
