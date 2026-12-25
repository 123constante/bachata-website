# Brief: Raffle screen finds the event on any of the organiser's pages
Brief-version: 2
Branch: claude/raffle-link-other-page
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 2 files, 120 lines
Design: none (bug fix, no screen change: the existing night view, for the right event)

## Goal
An organiser with two or more pages opens an event's Raffle screen by link (/account/p3/events/<series>/raffle, no ?o=) while another page is selected. It says "There is no event coming up" though dates exist.

## What main lacks
- extends: R4Raffle finds the event only among the selected page's rows -- grep: nightsOfChoice

## Files
- src/modules/organiser/p3/r4/R4Raffle.tsx
- src/modules/organiser/p3/r4/__tests__/raffleOtherPage.test.tsx (new)

## What to build
1. In `Raffle` (R4Raffle.tsx) the night comes from `useEventChoice().rows`, which holds only the selected page. When the series is not there, find it across all the organiser's pages (`useP3Home` + `rowsOf(home, organiserId)`) and pass that page to `nightsOfChoice`. Do not change the selected page, EventChoice or PageScope.
2. Keep today's behaviour when the series is on the selected page. While home is loading, do not flash the "no event coming up" line.
3. Test: two pages, event on the unselected one, shows its night; fails on the old code.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the screen is behind sign-in and that does not change.
- No signal: the existing home load error behaviour stays.
- Reload or Back: a reload of the link shows the same night.
- Second save: n/a because this change saves nothing.
- Account type: one page unchanged; two or more pages is the fix; test both.
- Off or not loaded: raffle flag off unchanged; home not loaded shows loading, not "no event".

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
