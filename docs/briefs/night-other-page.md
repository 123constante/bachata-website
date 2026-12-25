# Brief: organiser night screen finds the event on any of the organiser's pages
Brief-version: 2
Branch: claude/night-other-page
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 4 files, 160 lines
Design: none (bug fix, no screen change: the existing night view, for the right event)

## Goal
An organiser with two or more pages opens the night screen of an event of a page that is not selected (by link, or Back from the Raffle screen). Date, status, door numbers, money and raffle row are missing, and Share is disabled with "It gets a link once it is live".

## What main lacks
- extends: R4Night finds the event only among the selected page's rows -- grep: c.rows.find
- extends: the fix of #3632 is inline in R4Raffle.tsx, so R4Night cannot use it -- grep: look on every page

## Files
- src/modules/organiser/p3/r4/useRowOnAnyPage.ts (new: the one shared helper)
- src/modules/organiser/p3/r4/R4Night.tsx
- src/modules/organiser/p3/r4/R4Raffle.tsx
- src/modules/organiser/p3/r4/__tests__/nightOtherPage.test.tsx (new)

## What to build
1. Move the all-pages lookup of R4Raffle (useEventChoice rows first, then useP3Home + rowsOf for every page; never write the selected page) into one hook that returns the row, the page it belongs to, and whether home is still loading. R4Raffle uses it with no behaviour change.
2. R4Night uses it. Everything that depends on the event's page (nightsOfChoice, useP3RefLink, any other page id or name used for this event) uses the event's page, not the selected one. Keep hook order stable.
3. While the row is not found and home is still loading, never show "It gets a link once it is live".
4. Test: two pages, event on the unselected one, the night screen shows its date and Share is enabled, in both looks (flag organiserLookNight on and off). It must fail on the old code. raffleOtherPage.test.tsx stays green.
5. Grep p3/r4 for other selected-page-only lookups of one event and list them in the PR body. Do not change them.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the screen is behind sign-in and that does not change.
- No signal: the existing home load error behaviour stays.
- Reload or Back: reload of the link, and Back from the Raffle screen, show the same night.
- Second save: n/a because this change saves nothing and the cancel flow is not changed.
- Account type: one page unchanged; two or more pages is the fix; test both.
- Off or not loaded: both look flags behave the same; home not loaded never shows "once it is live".

## Done when
One push. The PR body goes in docs/handover/night-other-page.md below a `---` line, with "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in that body; last commit subject ends with the [worker-done ...] marker.
