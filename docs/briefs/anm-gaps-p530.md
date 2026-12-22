# Brief: Add next month: keep sheet with no signal, drop stored draft on success, fix flaky P530
Brief-version: 2
Branch: claude/anm-gaps-p530
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 5 files, 120 lines
Design: docs/handover/2026-12-22-add-next-month-signed-out.md

## Goal
Close the two gaps left in Add next month (owner 2026-12-22: "Fix both") and stop the flaky /account snapshot test that turned main red (owner: "Fix now"). No new visuals or copy.

## What main lacks
- extends: the gate keeps the held event on any failed re-read except a refusal or not-found -- grep: WorkspaceGate
- extends: a successful add removes the stored month draft before onAdded runs -- grep: dropMonthDraft
- extends: the account entry test waits out the One moment loading screen before snapshotting -- grep: One moment

## Files
- src/modules/organiser/p3/screens/EventPage.tsx
- src/modules/organiser/p3/screens/AddMonthSheet.tsx
- src/modules/organiser/p3/screens/__tests__/addMonth.screen.test.tsx
- src/modules/organiser/p3/tickets3/__tests__/halfMadeGateRemount.test.tsx
- tests/regression/today/account.today.test.tsx

## What to build
0. No INVENTORY.md: no screen, field or copy changes, only when the existing sheet and load-error card show.
1. EventPage.tsx `WorkspaceGate`: `blocked` is true only when there is no data, or the re-read fails with a refusal (`isAccessRefusal`) or not-found (`isNotFound`). A signed-out failure (`monthFailure(...).kind === 'signedOut'`) stays NOT blocked even if it also reads as a refusal. Every other failed re-read (no signal, server error) keeps the held event and any open sheet. A first load that fails still shows the same cards as today. Both flag branches.
2. halfMadeGateRemount.test.tsx: in `eventCardShows` use `resetQueries` instead of `invalidateQueries`, so there is no held data and the error card still shows. Do not change any assertion.
3. AddMonthSheet.tsx: on success call `dropMonthDraft(ws.series.id)` before `onAdded`.
4. New tests in addMonth.screen.test.tsx, run them against the unfixed code first and say they failed:
   a. no signal during Add, then a re-read that fails with a network error: sheet stays, typed draft unchanged, no load-error card; pressing Add again with signal sends the SAME idempotency key.
   b. a refusal or not-found on re-read still shows the not-yours / not-found card.
   c. signed out, then signed in, added successfully: no `p3-add-month:<seriesId>` entry left in sessionStorage.
5. account.today.test.tsx (flaky, run 51080371297): the 'no profile' case snapshotted the /finish-profile loading screen (heading "One moment") instead of the loaded one. In `settle`, also wait until no heading "One moment" is on screen. Do NOT update the .snap file.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
