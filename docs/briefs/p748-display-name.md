# Brief: fix(names): a typed display name is the public name for teachers (P748)
Brief-version: 2
Branch: claude/p748-display-name
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, 300 lines
Design: existing designs only (no layout or copy change; only which name text is shown)

## Goal
Public teacher pages, lists and page titles show the typed display name; first name + surname only when there is none (owner decision 2026-12-26).

## What main lacks
- extends: teacher pages, lists and titles build the name from first name + surname and ignore display_name -- grep: src/modules/person-page/worlds/teacher/model.ts

## Files
- src/modules/person-page/worlds/teacher/model.ts
- src/pages/TeacherProfile.tsx
- app/routes/teachers.tsx
- src/modules/teachers-directory/teachersList.ts
- src/modules/teachers-directory/teachersCity.ts
- app/lib/peopleListRows.trade.ts
- app/routes/city.teachers.tsx
- src/integrations/supabase/types.ts
- src/lib/personPublicName.ts (new)
- src/lib/__tests__/personPublicName.test.ts (new)

## What to build
1. Inventory first: check coverage by searching src and app for every reader of get_public_teacher_detail_v1, get_public_teacher_preview_v1, get_public_teachers_list_v1 and get_public_teachers_other_cities_v1 that builds a name from first_name + surname. Line numbers below are from main f6467ca1; re-find them.
2. These four RPCs already return a new last field display_name (live in production). Add it to their return types in src/integrations/supabase/types.ts, touching nothing else there.
3. New src/lib/personPublicName.ts, the one shared rule: trimmed display_name if non-blank, else trimmed first name + surname joined by one space. The database has already masked display_name and surname for people who hide their surname, so add no privacy logic.
4. Use it at: src/modules/person-page/worlds/teacher/model.ts:75, src/pages/TeacherProfile.tsx:297, app/routes/teachers.tsx:64-66 (page title), src/modules/teachers-directory/teachersList.ts:31, src/modules/teachers-directory/teachersCity.ts:134 (a display name alone now counts as a name), app/lib/peopleListRows.trade.ts:20, app/routes/city.teachers.tsx:78.
5. A reader outside the listed files: do not edit it, name it in the PR. Already known for the next job: organiser team and picker screens, dancer home, publicName.ts, DJ page personal name, CommunitySpotlight alt text.

### Tests
src/lib/__tests__/personPublicName.test.ts, table-driven: display name set, blank, null, spaces only; surname null; first name null; all empty. Run the existing tests of every changed file.

### What can go wrong (test each)
- Rows with no display_name field (cached data) fall back to first name + surname.
- Sorting, search filters and initials that use the name must use the same shared value.
- Files over 2 KB are edited through scripts/safe-edit.py.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: these pages are public and show the display name the same way
- No signal: unchanged existing loading and error states
- Reload or Back: unchanged; server and browser render the same name
- Second save: n/a because nothing is saved
- Account type: n/a because every visitor sees the same page
- Off or not loaded: a missing name field falls back to first name + surname, never "undefined"

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
