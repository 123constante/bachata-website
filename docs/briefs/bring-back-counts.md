# Brief: Count each sign-up question shown and answered
Brief-version: 2
Branch: claude/bring-back-counts
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 130 lines
Design: none (no screen change; counter calls only)

## Goal
Count how many people see and answer each onboarding question, so the owner has a baseline before reminders ship. Nothing on screen changes. The nine step names are already accepted by the database (admin PR #3773).

## What main lacks
- extends: no per-step counter for the onboarding poster questions -- grep: v3_partner

## Files
- src/lib/trackAuthStep.ts
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- tests/fixtures/auth-funnel-contract.sql
- src/lib/__tests__/trackAuthStep.contract.test.ts
- src/modules/dancer-app/screens/onboarding/__tests__/questionCounters.test.tsx (new)

## What to build
1. Add to AUTH_FUNNEL_STEPS, the SQL contract fixture and the contract test: v3_name, v3_city, v3_lead, v3_roles, v3_styles, v3_years, v3_partner, v3_photo, v3_bio.
2. In OnboardingV3 only (not PosterSteps, PosterFrame or photo/: another job holds them), poster flow only: send (v3_<step>, shown) once per step per visit when that question is on screen, and (v3_<step>, ok) once when the person answers it and the save succeeds. An explicit skip sends skipped. A failed save sends neither ok nor skipped. Back and re-answer does not count twice in the same visit. A Home bio top-up (bioOnly) is not counted.
3. Import trackAuthStep the same lazy way finishSetup does (bundle budget). A counter failure never blocks or delays a save.
4. Test: shown once, ok once, nothing on a failed save, a rejected counter call does not stop the flow.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a, these questions need a signed-in account.
- No signal: the save fails as today and no ok is counted; a lost counter call is ignored.
- Reload or Back: a reload counts shown again (events, not people); Back and re-answer in one visit counts once.
- Second save: no second ok for the same step in one visit.
- Account type: every account type that sees a question is counted the same way, no names sent.
- Off or not loaded: poster flag off sends nothing; a missing database function is swallowed.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
