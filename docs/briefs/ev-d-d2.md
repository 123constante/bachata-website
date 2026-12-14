# Brief: ev-d D2, one Marco row on the class sheet
Brief-version: 2
Branch: claude/ev-d-d
Lane: normal, Sonnet.

Size: 5 files, 120 lines
Design: frozen spec `docs/briefs/ev-d-spec/ev-d-scope-sheet.json` on branch brief/ev-d-d (`git fetch origin brief/ev-d-d && git show FETCH_HEAD:docs/briefs/ev-d-spec/ev-d-scope-sheet.json`). Grep it, do not read it whole.

## What main lacks
- adds: one teacher row on the flag-on class sheet -- grep: ClassInvites in src/modules/organiser/p3/v2/SessionSheetV2.tsx

## Goal
Fix the cause of the doubled teacher on the class sheet, and undo the test-data workaround. Review of PR #3170 failed it for hiding the problem in the data.

## First
`git merge origin/main` into the branch (PRs #3169, #3171, #3172 are merged).

## What to build
1. Undo the scope-sheet Marco change in the fixtures: Marco is a session person again for that case, so the date timeline shows "Marco Invited" (spec y 171) and the seeded "not claimed" lookup matches the teacher ids again. Keep the repeats-saved and date-saved changes.
2. Class sheet: a teacher who is a session person AND has an open invite is drawn once, not twice (today: TeacherRow plus a ClassInvites pending row; see SessionSheetV2.tsx around the `renderPerson` / `ClassInvites` block). The one row shows name, "Invited, not joined yet", Resend and Remove, as in the spec, before "+ Add a teacher". A pending invite for somebody who is NOT a session person still shows. Only under flag organiserMatchEventPage; flag off renders the same as today.
3. Same group: "None yet" must not show above a pending invite row (PeopleGroup.tsx).
4. Tests: the doubled teacher renders exactly once (not zero, not two); Sofia's "Not claimed" tag is still there; flag off unchanged. Run each new assertion in your head against the old code: it must fail there.

## Files
- src/modules/organiser/p3/r4/__fixtures__/eventDatesFixture.ts
- src/modules/organiser/p3/r4/__fixtures__/__tests__/eventDatesFixture.test.tsx
- src/modules/organiser/p3/v2/SessionSheetV2.tsx or ClassInvites.tsx
- src/modules/organiser/p3/v2/PeopleGroup.tsx
- one test file under src/modules/organiser/p3/v2/__tests__/

## Do NOT touch
Any save command. Any other fixture case.

## Done when
CI is green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply.
Read this brief with `git fetch origin brief/ev-d-d2 && git show FETCH_HEAD:docs/briefs/ev-d-d2.md`. Never run `gh api`.

## Verified on real data
- Shapes surveyed: fixtures only.
