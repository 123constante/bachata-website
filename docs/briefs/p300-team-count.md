# Brief: You hub vs Team page: same people count (P300)
Brief-version: 2
Branch: claude/p300-team-count
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 30 lines

## Goal
Flag organiserLookYou only. The You hub says "Team 4 people" (ctx.members.length) but the Team page big number (TeamLookCount n={rows.length}, R4TeamR2.tsx:228) counts every row, including expired door helpers (kind 'door-expired') and door rows, so it says 7. Make the Team page number count the same people as the hub.

## What main lacks
- Team page big number must not count expired door rows (door-expired) so it matches the hub -- grep: countTeamPeople

## Files
- src/modules/organiser/p3/r4/R4TeamR2.tsx
- src/modules/organiser/p3/r4/__tests__/r4TeamR2.matrix.test.tsx

## What to build
1. In R4TeamR2.tsx add exported `countTeamPeople(rows: R4TeamR2Row[]): number` = rows with kind === 'normal'. Use it in place of rows.length at the TeamLookCount line. Do not change the list shown, only the number.
2. Add tests in r4TeamR2.matrix.test.tsx: 4 normal + 1 live door + 2 expired door rows gives 4; all normal gives its length; empty gives 0.
3. Flag off: screen unchanged (the line is already behind flags.organiserLookYou).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
