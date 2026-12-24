# Brief: fix(ui): page transition must not pin fixed boxes to the page (P655)
Brief-version: 2
Branch: claude/page-transition-fixed
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 40 lines
Design: none (small bug fix, no new screen)

## Goal
A fixed-position box inside a page stays pinned to the screen after the page transition ends.

## What main lacks
- extends: add transitionEnd to the 'in' variant of pageVariants so the finished page has filter none (a leftover blur(0px) makes every position:fixed child pin to the page, not the screen); keep the fade and slide as now -- grep: pageVariants
- extends: add one test that fails on today's code: after the enter animation the box has no blur filter; search for fixed-position boxes inside pages wrapped by PageTransition in AnimatedRoutes.tsx and list in the PR any that relied on page pinning -- grep: PageTransition

## Files
- src/components/PageTransition.tsx
- src/components/__tests__/PageTransition.test.tsx (new)

## What to build
1. Add transitionEnd filter none to the in variant.
2. Add the test.
3. List in the PR the fixed boxes found inside wrapped pages.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because layout only, same for signed in or out
- No signal: n/a because nothing is fetched or saved
- Reload or Back: Reload shows the page with no filter after the enter animation; Back keeps the exit fade and slide as now
- Second save: n/a because nothing is saved
- Account type: n/a because layout only
- Off or not loaded: n/a because no switch and no data

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
