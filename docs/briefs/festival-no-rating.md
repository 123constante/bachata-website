# Brief: My Attendance: no rating link on a festival
Brief-version: 2
Branch: feat/festival-no-rating
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 120 lines
Design: https://claude.ai/artifact/SA5ze1cNercRpiivxWXyhU (owner said "build this" 2026-12-30)

## Goal
Owner decision 2026-12-30: a festival as a whole has no level, so My Attendance must not offer "Rate the dancing level" on a festival night. The card is otherwise unchanged.

## What main lacks
- My Attendance offers Rate the dancing level on a festival -- grep: isFestivalNight

## Files
- src/pages/MyAttendance.tsx
- src/modules/dancer-app/screens/nights/nightsModel.ts
- src/modules/going/goingRpc.ts
- src/modules/going/useNightGoing.ts
- tests/client/myAttendance.test.tsx

## What to build
1. get_my_going_v1 will send "series_format" (string or null) on each night; a sibling database PR adds it. goingRpc.ts: add series_format?: string | null to MyGoingNight and parse it in parseMyNight. A missing key means not a festival, so this is safe to ship before the database change.
2. nightsModel.ts: carry it onto Night and export isFestivalNight(n) (true only for 'festival').
3. MyAttendance.tsx: canRate is false for a festival night. No other text or layout change.
4. useNightGoing.ts: only if the type needs it in stubNight.
5. Tests: a festival night has no rating link; party and class nights keep it; a missing field keeps it.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the page is behind sign-in and that does not change
- No signal: the existing read-failed state is unchanged; no new read
- Reload or Back: n/a because nothing is typed or saved on this change
- Second save: n/a because nothing is saved
- Account type: same for every signed-in account type; the list is the viewer's own nights
- Off or not loaded: missing or null series_format (old database) keeps the link as today

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
