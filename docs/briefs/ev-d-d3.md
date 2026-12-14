# Brief: ev-d D3, fixture only (drop the app name-merge)
Brief-version: 2
Branch: claude/ev-d-d
Lane: normal, Sonnet.

Size: 5 files, 120 lines
Design: frozen spec `docs/briefs/ev-d-spec/ev-d-scope-sheet.json` on branch brief/ev-d-d (`git fetch origin brief/ev-d-d && git show FETCH_HEAD:docs/briefs/ev-d-spec/ev-d-scope-sheet.json`). Grep it, do not read it whole.

## What main lacks
- adds: fixture case where Marco is drawn once on the class sheet -- grep: ev-d-scope-sheet in src/modules/organiser/p3/r4/__fixtures__/eventDatesFixture.ts

## Goal
The last commit (D2) changed the app to merge a session teacher and a pending invite by NAME. Review failed it: Remove on the merged row does not remove the teacher, and in real data an invite never adds a session person, so the doubled row cannot happen. Drop every app change and fix the fixture only.

## What to build
1. Restore to origin/main (`git checkout origin/main -- <file>`): `src/modules/organiser/p3/v2/PeopleGroup.tsx`, `src/modules/organiser/p3/v2/SessionSheetV2.tsx`. Delete `src/modules/organiser/p3/v2/__tests__/oneTeacherRow.test.tsx`.
2. In `eventDatesFixture.ts`, for case `ev-d-scope-sheet` only: Marco is NOT a session person of the Beginners class (he is only the pending invite). Commit acb7bccbb had this (comment `withoutMarco`); `git show acb7bccbb -- <fixture>` shows the code. Keep the repeats-saved and date-saved changes as they are now.
3. acb7bccbb had a bug: after dropping Marco, the "not claimed" query key built from the teacher ids no longer matched what seedNight seeds, so Sofia lost her "Not claimed" tag. Seed `unclaimedKey` for the new id list on those nights, for this case.
4. Test in `eventDatesFixture.test.tsx` on the `ev-d-scope-sheet` page: inside the sheet Marco appears exactly once, and Sofia shows "Not claimed". Both must be real assertions that fail if the change is undone.

The date timeline behind the sheet no longer says "Marco Invited" in this case. That is accepted: the sheet covers that chip in the frozen frame.

## Files
- src/modules/organiser/p3/r4/__fixtures__/eventDatesFixture.ts
- src/modules/organiser/p3/r4/__fixtures__/__tests__/eventDatesFixture.test.tsx
- src/modules/organiser/p3/v2/PeopleGroup.tsx (restore only)
- src/modules/organiser/p3/v2/SessionSheetV2.tsx (restore only)
- src/modules/organiser/p3/v2/__tests__/oneTeacherRow.test.tsx (delete)

## Do NOT touch
Any app code beyond the two restores. Any other fixture case.

## Done when
`git diff origin/main --stat` lists only the two fixture files. CI is green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply.
Read this brief with `git fetch origin brief/ev-d-d3 && git show FETCH_HEAD:docs/briefs/ev-d-d3.md`. Never run `gh api`.

## Verified on real data
- Shapes surveyed: fixtures only (test data change; no query or screen change).
