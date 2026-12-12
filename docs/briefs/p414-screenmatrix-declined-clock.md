# Brief: Fix the clock-dependent join:declined row in refusal.screenMatrix.test.tsx (P414)
Brief-version: 2
Branch: claude/p414-screenmatrix-declined-clock
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 1 files, about 3 lines

## Goal
The row `join:declined says what to do` of the refusal screen matrix test calls `declinedNextLine('2026-12-12')` with the real clock. From 2026-12-12 UTC the function answers "ask again from today", so the weekday regex fails and unit-shard 1/4 is red on every PR. Make the row independent of the real clock. Test-only change.

## What main lacks
- the join:declined row of the refusal screen matrix test passes a fixed NOW so it does not go red on the day it names -- grep: declinedNextLine('2026-12-12', NOW)

## Files
- src/modules/organiser/p3/__tests__/refusal.screenMatrix.test.tsx

## What to build
1. In that file, add `const NOW = new Date('2026-10-30T12:00:00Z');` (same value as `src/modules/organiser/home/onboarding/__tests__/declinedAskAgain.test.ts:5`) near the top, and change the row at about line 81 so every `declinedNextLine(x)` call passes `NOW` as the second argument (`declinedNextLine('2026-12-12', NOW)`, `declinedNextLine(null, NOW)`). Check the real signature of `declinedNextLine` in `src/modules/organiser/home/onboarding/onboardingModel.ts` first; keep the regex.
2. Run `npx vitest run src/modules/organiser/p3/__tests__/refusal.screenMatrix.test.tsx` and also `src/modules/organiser/home/onboarding` and `src/modules/organiser/p3/onboarding` test folders: all green. No other test or source file changes.

## Rules for this job
- Read this brief with `git fetch origin brief/p414-screenmatrix-declined-clock` then `git show FETCH_HEAD:docs/briefs/p414-screenmatrix-declined-clock.md`. Never call `gh api`.
- Push the branch early. Keep CRLF or LF exactly as on main (edit with the repo's safe-edit script, see the project CLAUDE.md).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, test-only / - Checks run: / - NOT verified:); tests green; last commit subject ends with the [worker-done ...] marker. Tests-only PR: delete the Phone QA section.
