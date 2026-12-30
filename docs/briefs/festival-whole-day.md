# Brief: Festivals add to calendar and Google data as whole days, first to last
Brief-version: 2
Branch: claude/festival-whole-day
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 6 files, 600 lines
Design: none (db/docs/ci), no screen change

## Goal
Festivals only: Add to Calendar (Google, Outlook, .ics) and Google data (JSON-LD) cover the first to last festival day as whole days, never a clock time. A coming database change lets a festival have no start or end time; nothing may then print a blank or 00:00, or drop the date. Other event types behave exactly as today.

## What main lacks
- festival Add to Calendar links and Google data cover the first to last day as whole days -- grep: festivalWholeDayRange
- tests prove a festival with null start and end writes a date and never 00:00 or Invalid Date -- grep: festivalWholeDay.test

## Files
- src/pages/FestivalDetail.tsx
- src/lib/time/wallClock.ts
- app/routes/api.ics.calendar.tsx
- src/lib/buildEventJsonLd.ts
- src/components/search/explore/exploreFilters.ts
- tests/festivalWholeDay.test.ts (new)

## What to build
1. Trace where a festival's first and last day come from on each surface (programme days, occurrence_date, date_start/date_end) and prove it from the reader code; do not assume a start instant exists.
2. One shared helper festivalWholeDayRange(firstKey, lastKey) in src/lib/time/wallClock.ts, built on allDayDateRange (the end is exclusive: day after the last day). Use it for the Add to Calendar links and .ics on FestivalDetail, the festival rows of app/routes/api.ics.calendar.tsx (today line 90 writes no date lines when start is null), and JSON-LD startDate/endDate (DATE only, both days).
3. grep every consumer of start/end time for festival rows, including src/components/search/explore/exploreFilters.ts:176 (an untimed festival must group under its date, not "Date to be confirmed") and the event page path. A consumer outside Files that would break: list it in the PR body, do not edit it.
4. Tests in tests/festivalWholeDay.test.ts: one-day, three-day, month and year boundary, BST change; null start and end; a non-festival is unchanged.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: festival page, links and .ics feed work the same signed out as signed in.
- No signal: n/a because the links are built from data already on the page.
- Reload or Back: server and client render the same JSON-LD and links (no hydration difference).
- Second save: n/a because nothing is saved.
- Account type: n/a because every visitor sees the same links and data.
- Off or not loaded: no readable first day means no calendar link and no JSON-LD date, never "Invalid Date"; cancelled or past festivals behave as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
