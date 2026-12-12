# Brief: Keep the past: toast second line after removing an event that ran
Brief-version: 2
Branch: claude/keep-past-toast
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, about 30 lines

Design: https://claude.ai/artifact/C7XHEW6dr7YDbSWBy7xE91 (owner said "build this"; the finished step of the Remove event flow).

## Goal
When an organiser removes an event and past dates stay, the message says so on two lines. Behind the existing flag organiserKeepPast (no new switch).

## What main lacks
- after removing an event that keeps past dates the toast has no second line -- grep: Past dates stay on your page.

## Files
- src/modules/organiser/p3/screens/StatusSheet.tsx
- src/modules/organiser/p3/r4/r4.css
- src/modules/organiser/p3/r4/r4EventsMatch.css
- src/modules/organiser/p3/screens/__tests__/removeToast.test.tsx (new)

## What to build
0. Write INVENTORY.md first (do not commit it): every way the remove message is shown (grep p3Toast, RemovedToast, RemovedBlock), each with file:line. Report the coverage count at the end.
1. StatusSheet.tsx, the `onDone` call after a successful remove (inside `step === 'remove' && flags.organiserKeepPast`): when `rp.stays` the text is `'Moved to Finished.\nPast dates stay on your page.'`. When not `rp.stays` it stays exactly `'Removed from your events.'`.
2. Add `white-space: pre-line;` to `.r4-toast` (r4.css) and to `.r4me .r4me-removed` only (r4EventsMatch.css; do not change `.r4me-fin`). No other style change.
3. Test: with the flag on, removing an event that has a past date passes the two-line text to the events page; one with no past date passes `'Removed from your events.'`. Run the new test against the unfixed code first: the two-line case must fail.
4. Do not touch the flag-off path or src/modules/organiser/p3/v2.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
