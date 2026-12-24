# Brief: Festivals stay listed until they end; calendar month step and festival countdown use London day maths (P672 P673 P674)
Brief-version: 2
Branch: claude/bugfix-festival-calendar-dates
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, 220 lines
Design: none (no screen change) - bug fixes only; layout, classes and copy stay exactly as they are

## Goal
Three live date bugs, one cause: a London date key (YYYY-MM-DD) handled as a JS Date instant or checked on the start day only. Fix each through one shared helper and pin it with table tests. Owner click 2026-12-24: "Fix 1-4 incl. calendar".

## What main lacks
- Festival lists keep a multi-day festival until its end date -- grep: isFestivalStillOn
- Calendar month step anchored on day 1 so the 29th-31st cannot skip a month -- grep: stepMonthFromFirst

## Files
- src/lib/festivalsList.ts
- src/pages/FestivalHub.tsx
- src/lib/festivalCountdown.ts
- src/components/EventCalendar.tsx
- src/lib/__tests__/festivalsList.v2.test.ts
- src/lib/monthStep.ts (new)
- src/lib/__tests__/monthStep.test.ts (new)
- src/lib/__tests__/festivalCountdown.hub.test.ts (new)

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) every caller of `filterUpcomingFestivals` (expected: `FestivalHub.tsx` about line 93, `useUpcomingFestivalsGlobal.ts` about line 22, `searchRpc.ts` about line 183) and whether its rows carry `end_date` (v1 fallback rows do not: `festivalsList.ts` about line 71);
(b) every place the hub turns a festival date into a `Date` (`FestivalHub.tsx` about lines 82, 210, 247) and what `getCountdown` prints for each range of time left;
(c) every `setMonth(` in `src/components/EventCalendar.tsx` and what reads `currentDate` (the month window about lines 125-135).
Coverage: every row of the inventory is either fixed by this PR or listed under "Not changed" with a reason.

## What to build
1. `src/lib/festivalsList.ts`: add exported `isFestivalStillOn(f, londonTodayKey)` = `(f.end_date ?? f.date ?? '') >= londonTodayKey`, and make `filterUpcomingFestivals` call it. A festival with no `end_date` behaves exactly as today. Keep the existing comment; add one line saying the boundary is the END day. Do not add a second predicate anywhere; callers keep calling `filterUpcomingFestivals`.
2. `src/lib/festivalCountdown.ts`: add an exported pure helper for the hub pill that takes the raw `date || start_time` value, an optional end value and `now`, resolves a date-only value through the existing `festivalDayKey` and `londonDaysFromTodayForKey` (never `new Date('YYYY-MM-DD')`), and returns the same texts `getCountdown` prints today for future days. On the start day it must NOT read "Now!" from 01:00 for a date-only value: for a date-only start the start day reads the same as the grid card ("Today"); between start and end day (inclusive) it reads "Now!" only when the row has an `end_date` and today is after the start day, or when a real `start_time` instant has passed. State the exact table you chose in the PR body.
3. `src/pages/FestivalHub.tsx`: `getCountdown` uses that helper. No class, markup or copy change beyond the corrected text. `dateLabel` stays.
4. `src/lib/monthStep.ts` (new): `stepMonthFromFirst(d: Date, delta: number): Date` returns a new Date on day 1 of the month `delta` months away (`new Date(d.getFullYear(), d.getMonth() + delta, 1)`), same local-time basis the calendar uses today.
5. `src/components/EventCalendar.tsx`: `navigateMonth` (about lines 149-156) uses `stepMonthFromFirst(prev, direction === 'next' ? 1 : -1)`. THIS IS THE ONLY EDIT ALLOWED IN THIS FILE: one import line and the body of that one function. No layout, class, density or text change (owner click 2026-12-24 covers the logic fix only). If anything else reads the day-of-month of `currentDate`, stop and say so in the PR body instead of changing it.
6. Tests. Run each new test against the unfixed code first and paste the failing output in the PR body.
   - `festivalsList.v2.test.ts`: table for a 3-day festival on day before, day 1, middle day, last day, day after; a one-day festival; a row with `end_date` null; a row with `date` null.
   - `monthStep.test.ts`: next and prev from the 28th, 29th, 30th and 31st of every month of 2026 and of Jan-Mar 2028 (leap year): result month is exactly one away, day is 1.
   - `festivalCountdown.hub.test.ts`: date-only start at 00:30, 01:30 and 23:30 London time on the start day in July (BST) and in January (GMT); day before; middle day of a 3-day festival; day after the end.

## Do NOT touch
calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, src/lib/londonDate.ts, src/lib/eventCategory.ts, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. EventCalendar.tsx: only the edit in step 5.
Never run `gh api`. Read this brief with `git fetch origin brief/bugfix-festival-calendar-dates && git show FETCH_HEAD:docs/briefs/bugfix-festival-calendar-dates.md`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same lists and calendar as signed in; these pages are public and the fix does not read the session.
- No signal: n/a because no fetch, cache or error path changes; the existing offline states stay.
- Reload or Back: the calendar opens on the current month again as today; the festival list is recomputed from the London today key on each load.
- Second save: n/a because nothing here saves.
- Account type: n/a because the result is the same for every account type.
- Off or not loaded: v1 fallback rows have no end_date, so the filter falls back to the start date as today; while loading, the hub pill stays on its existing mount gate.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Shapes to survey read-only (counts only): festivals with end_date null, end_date equal to date, end_date after date, date null.
