# Brief: Fix main red: catchall paths + clientErrorReporter import
Brief-version: 2
Branch: claude/fix-main-red-p320
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 8 lines

## Goal
Main is red since 407b7d3 (open problem P320). Make the two failing unit tests pass again without touching the tests. Nothing else.

## What main lacks
- extends: CATCHALL_CLIENT_PATHS lists the three new routes /all-profiles, /admin/teachers-unclaimed, /claim/teacher-link/:token -- grep: teachers-unclaimed
- extends: clientErrorReporter.ts imports nothing -- grep: LONG_HEX_RE

## Files
- src/components/catchallClientPaths.ts
- src/lib/clientErrorReporter.ts

## What to build
1. tests/catchallClientPaths.test.ts fails: src/components/AnimatedRoutes.tsx has <Route path> literals that CATCHALL_CLIENT_PATHS lacks. Add exactly the missing ones: '/all-profiles', '/admin/teachers-unclaimed', '/claim/teacher-link/:token' (flag-gated routes still count, the test regex reads the literal). Run the test to confirm the lists then match; add nothing else.
2. tests/clientErrorReporterLazy.test.ts "the reporter itself imports nothing" fails: clientErrorReporter.ts line 54 has `import { LONG_HEX_RE } from './scrubPathSecrets';`. Remove the import and define the same regex locally in clientErrorReporter.ts: `const LONG_HEX_RE = /[0-9a-f]{32,}/gi;` with a one-line comment "copy of scrubPathSecrets.LONG_HEX_RE; this file must import nothing (clientErrorReporterLazy.test.ts)". Do NOT edit src/lib/scrubPathSecrets.ts or webVitals.ts. Keep the replace chain behaviour identical.
3. Run the whole unit suite (npm run test:unit) and check the "unit (Europe/London, full)" CI job's steps in .github/workflows; it also failed on main. If something other than these two tests is red, list it in the PR body and do not fix it.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, tests/**, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
