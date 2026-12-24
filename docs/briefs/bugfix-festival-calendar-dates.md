# Brief: Calendar month step cannot skip a month on the 29th to 31st (P673)
Brief-version: 2
Branch: claude/bugfix-festival-calendar-dates
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, 80 lines
Design: none (no screen change) - bug fix only; layout, classes and copy stay exactly as they are

## Goal
The calendar's next and prev month buttons skip a month on the 29th to 31st (Classes and Parties pages): `navigateMonth` calls `setMonth(getMonth() + 1)` on a date that keeps today's day number, so 31 January plus one month lands in March. Anchor the step on day 1 and pin it with a table test. Owner clicks 2026-12-24: "Fix 1-4 incl. calendar", then "Pro" after the critique. The festival and link bugs from the same hunt are in PR #3625 (another job); do not touch them.

## What main lacks
- Calendar month step anchored on day 1 so the 29th-31st cannot skip a month -- grep: stepMonthFromFirst

## Files
- src/components/EventCalendar.tsx
- src/lib/monthStep.ts (new)
- src/lib/__tests__/monthStep.test.ts (new)

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) every `setMonth(` in `src/components/EventCalendar.tsx`;
(b) everything that reads `currentDate` there (the month window about lines 125-135, the header label, the selected day) and whether it uses the day-of-month;
(c) every other `setMonth(` in `src` outside tests, with one line each on whether it can skip a month the same way.
Coverage: every row of the inventory is either fixed by this PR or listed under "Not changed" with a reason. Rows from (c) outside Files are not edited: list them at the top of the PR body as follow-ups.

## What to build
1. `src/lib/monthStep.ts` (new): `stepMonthFromFirst(d: Date, delta: number): Date` returns a new Date on day 1 of the month `delta` months away (`new Date(d.getFullYear(), d.getMonth() + delta, 1)`), same local-time basis the calendar uses today.
2. `src/components/EventCalendar.tsx`: `navigateMonth` (about lines 149-156) uses `stepMonthFromFirst(prev, direction === 'next' ? 1 : -1)`. THIS IS THE ONLY EDIT ALLOWED IN THIS FILE: one import line and the body of that one function. No layout, class, density or text change (the owner's click covers the logic fix only). If anything else reads the day-of-month of `currentDate`, stop and say so in the PR body instead of changing it.
3. `monthStep.test.ts`: next and prev from the 28th, 29th, 30th and 31st of every month of 2026 and of Jan-Mar 2028 (leap year): the result month is exactly one away, the day is 1; December to January and back changes the year. Run it against the old expression first (`setMonth(getMonth() + 1)` on the same dates) and paste the failing output in the PR body.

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
