# Brief: Remove sheet: a paused event must not promise nights from the pause day on
Brief-version: 2
Branch: claude/paused-remove-dates
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, ~40 lines
Design: none (logic only; existing sheet wording, counts change)

## Goal
A paused event ran nothing from its pause day (event_series_p5.paused_on) on, and the server series.remove does not keep those nights. The Remove sheet and row still count them as staying. Make removePlan match the server.

## What main lacks
- extends: removePlan ignores the pause day -- grep: removePlan

## Files
- src/modules/organiser/events/eventModel.ts
- src/modules/organiser/p3/data/eventPage.ts
- src/modules/organiser/shared/__tests__/seriesCommands.test.ts

## What to build
1. eventModel.ts: add pausedOn (YYYY-MM-DD or null) to EventWorkspace, mapped from the series row paused_on the same way endedOn is mapped from ended_on. admin_event_workspace_p5 builds the series object from _snapshot_series_p5; if paused_on is not in that payload, say so in the PR body and stop (needs an admin-repo change).
2. eventPage.ts removePlan: when the series lifecycle is paused and pausedOn is set, a date on or after pausedOn and before today does not count as staying (an answered today ran still counts, as on the server). Live events: unchanged.
3. seriesCommands.test.ts: cases for paused with nights both sides of the pause day, only nights after the pause day (stays false), paused with no pausedOn (unchanged).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
