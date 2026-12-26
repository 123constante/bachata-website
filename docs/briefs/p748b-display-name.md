# Brief: fix(names): display name wins in the remaining name readers (P748 job 2)
Brief-version: 2
Branch: claude/p748b-display-name
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 13 files, 300 lines
Design: existing designs only (no layout or copy change; only which name text is shown)

Read this brief with git fetch + git show. Never run `gh api` (it hangs on a permission prompt in this repo).

## Goal
The places job 1 (PR #3678, merged) left out also show the typed display name (owner decision 2026-12-26).

## What main lacks
- extends: these readers still build the name from first name + surname -- grep: src/modules/organiser/dates/teacherList.ts

## Files
- src/modules/organiser/dates/teacherList.ts
- src/modules/organiser/edit-in-place/TeamVisibilitySheet.tsx
- src/modules/dancer-app/screens/home/homeModel.ts
- src/modules/dancer-app/api/publicName.ts
- src/modules/person-page/worlds/dj/model.ts
- middleware.ts
- src/lib/personPublicName.ts
- tests of the above, plus one row with a differing display name in teacherWorld.matrix.test.tsx and TeachersOtherCities.test.tsx

## What to build
1. teacherList.ts (organiser teacher picker): use personPublicName (src/lib/personPublicName.ts). get_public_teachers_list_v1 already returns display_name, masked for hidden surnames. Keep the hide_surname guard on the surname passed in. Sorting uses the same name.
2. TeamVisibilitySheet.tsx defaultFetchNames: also select display_name; trimmed non-blank display_name wins, else first name + surname.
3. homeModel.ts preview card (line ~47): the name is what the public page shows, so use ownPublicName(p) from dancer-app/api/publicName; nameMissing when it equals NO_NAME_YET. The "Hi <first name>" title stays.
4. dancer-app/api/publicName.ts: mirror the live database rule for a hidden surname. The typed display name shows as typed unless it holds part of the surname; only then cut to first name (else first word). Database rule: dn = lower(unaccent(display_name)) with every non-letter, non-digit removed; parts = lower(unaccent(surname)) split on non-letters/non-digits, empty parts dropped; "shows surname" = any part is a substring of dn. When there are no parts or dn is empty the database answers TRUE (cut). In TypeScript: NFD normalise, strip combining marks, and split on /[^\p{L}\p{N}]+/u. Update the file comment.
5. worlds/dj/model.ts ~53: get_public_dj_v1.display_name is COALESCE(dj_name, person name). So only when dj_name is blank, pass row.display_name into resolvePublicName; when dj_name is set keep first name + surname. Add display_name to the row type.
6. middleware.ts ~201 (teacher share card): get_public_teacher_preview_v1 returns display_name; use personPublicName. middleware runs at the edge: check how it resolves imports and keep the `@/` alias out of its import chain if it cannot resolve it.
7. Do not edit: CommunitySpotlight.tsx (it reads the raw table; adding display_name could expose a hidden surname), organiser/dates/peoplePicker.ts (already uses display_name for teachers). Say so in the PR.

### What can go wrong (test each)
- Missing display_name field (cached data) falls back, never "undefined".
- Hidden surname: accented surname, two-part surname, no surname, display name containing the surname, display name not containing it.
- DJ with a DJ name is unchanged.
- Files over 2 KB are edited through scripts/safe-edit.py.
- If a CI guard refuses mixing dancer-app and other code in one PR, keep the other changes and name the dancer-app ones in the PR.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public share card and DJ page show the same name
- No signal: unchanged existing loading and error states
- Reload or Back: unchanged
- Second save: n/a because nothing is saved
- Account type: organiser picker and team sheet are organiser-only; home card is the dancer's own
- Off or not loaded: a missing name field falls back, never "undefined"

## Done when
One push; PR body filled in (no "TO FILL" left) with "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; test files typecheck; last commit subject ends with the [worker-done ...] marker.
