# Brief: name rule: the other name screens use the one first-name rule
Brief-version: 2
Branch: claude/name-rule-forms
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 8 files, 300 lines
Design: branch claude/name-rule-draw at 2c9503777, folder prototype/name-rule/ (owner "Build this" 2026-12-28, version 1798421828-7eab, mockup FROZEN); approved page https://claude.ai/artifact/UCoRZaut8D1jQ6c3Q84EUm
MERGE IS HELD by the orchestrator: it merges together with admin PR 3797 (the database side). Do not merge.

## Goal
Every other screen that saves a first name applies the same rule as the sign-up step (3+ letters, max 40). No new look.

## What main lacks
- the shared rule on class join, teacher check, profile editor, claim, admin join and add person -- grep: firstNameProblem

## Files
- src/modules/class-join/ClassJoinPage.tsx
- src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx
- src/modules/dancer-app/screens/me/model.ts
- src/modules/organiser/claim-link/AboutYouScreen.tsx
- src/modules/admin-organisers/join/AboutStep.tsx
- src/modules/admin-organisers/senderModel.ts
- src/modules/organiser/p3/onboarding/personModel.ts
- tests/client/firstNameScreens.test.tsx (new)

## What to build
No new look: each screen keeps its own design; only the rule and its message change.
1. Class join, teacher profile check, profile editor (me/model.ts), claim AboutYouScreen, admin-organisers join + sender, and organiser add person: use firstNameProblem and cleanFirstName from src/modules/dancer-app/firstNameRule.ts (already on main). Keep each screen's own look and empty-state wording; the message texts come from the rule file. A short name must not save; typed input is kept. A person with a short stored name must still be able to change their photo or other fields without retyping the name where the screen does not send the name.
2. Door lists, guest lists and "going" typed names keep today's rule. Raffle-win screens belong to another job: do not touch.
3. Tests: each screen in step 1 refuses a 2-letter name and keeps it in the box. Run new tests against unchanged main first.

## Prototype checklist
- [ ] Each listed screen refuses a 2-letter first name with the message from the rule file
- [ ] Typed name stays in the box after a refusal
TAP TABLE in the handover: button | destination.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/raffle-win/**, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (if a listed path is wrong, use the real one and say so in the PR).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public screens (class join, claim) refuse short names.
- No signal: a failed save keeps the typed name.
- Reload or Back: the stored name is read again and shows in the box.
- Second save: ignored while busy; saving the same name twice is harmless.
- Account type: the rule applies to every person; organiser names are not touched.
- Off or not loaded: no switch; loading must not overwrite what was typed.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
