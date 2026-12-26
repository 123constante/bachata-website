# Brief: Delete the face switches in the organiser and area photo callers
Brief-version: 2
Branch: claude/face-photo3-sweep-a
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, 600 lines
Design: none. No screen changes: every screen looks and behaves exactly as it does today with both switches on.

## Goal
Both switches are on for everyone in production (`facePhoto` since 2026-12-13, `facePhoto2` since 2026-12-16). Delete them and every code path that only ran with them off. Behaviour = what production does today with `flags.facePhoto === true` and `flags.facePhoto2 === true`. Where the code says "facePhoto2 wins over facePhoto", keep the facePhoto2 path and delete the facePhoto-only path.

## What main lacks
- extends: facePhoto and facePhoto2 are still switches in featureFlags -- grep: facePhoto2

## Files
- src/modules/organiser/claim-link/AboutYouScreen.tsx
- src/modules/organiser/p3/onboarding/PersonFlow.tsx
- src/modules/organiser/self-signup/SelfSignupPage.tsx
- src/modules/admin-organisers/join/AboutStep.tsx
- src/modules/areas/shared/LineupList.tsx
- src/modules/areas/shared/RoleAreaPage.tsx
- src/modules/areas/teacher/finish/FinishYourPage.tsx
- src/modules/organiser/p3/onboarding/__tests__/photoFace.flag.test.tsx
- src/modules/organiser/p3/onboarding/__tests__/photoFrame.flag.test.tsx
- src/modules/areas/__tests__/roleAreaPhotoBusy.test.tsx

Test files of the same modules that break may be edited too.

## What to build
This is one of three slices. The two flags stay defined in featureFlags.ts; a later slice removes them and the flag code inside src/components and src/lib. Edit no file there.
1. In the files listed, keep every `facePhoto` / `facePhoto2` flag-on branch and delete the other branch, with props, helpers and words no longer used.
2. Callers of the photo uploader pass their busy callback always (no `flag ? setPhotoBusy : undefined`).
3. Tests of these files: keep every test of flag-on behaviour; delete only flag-off tests. Tests that render the shared components still need the flag mock set to true.
4. No new behaviour, no restyle, no other switch, no refactor beyond the deletion.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/** (except a json file listed under Files), src/lib/**, src/components/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because no behaviour changes; the existing flag-on tests stay green.
- No signal: n/a because no behaviour changes.
- Reload or Back: n/a because no behaviour changes.
- Second save: busy state still blocks Save and Continue on every caller (point 3); existing tests cover it.
- Account type: couple-act tick stays only where it is today.
- Off or not loaded: the face model failing to load still lets the photo through, as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
