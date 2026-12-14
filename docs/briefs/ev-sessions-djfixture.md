# ev-sessions: fixture page shows the DJ picker case (test page only)

Size: 2 files, 20 lines
Design: frozen ev-sessions mockup, case ev-s-picker-dj: "Add a DJ", empty search box, rows "DJ Leo", "DJ Mia", "DJ Sam" (initials circle and name, no second line).

Never run `gh api`. Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Start from current main, which must contain `browseQueryKey` in `src/modules/organiser/dates/peoplePicker.ts`. If it does not, stop and report.

## What main lacks
- extends: the case ev-s-picker-dj is listed in NOT_COVERED, but the app now lists DJs before typing -- grep: NOT_COVERED

## Files
- `src/modules/organiser/p3/r4/__fixtures__/eventSessionInviteFixture.ts`
- `src/modules/organiser/p3/r4/__fixtures__/__tests__/eventSessionInviteFixture.test.tsx`

## Changes
1. In `seedInvite`, seed `browseQueryKey('djing')` with three rows named DJ Leo, DJ Mia, DJ Sam (use the existing `row` helper).
2. Remove `ev-s-picker-dj` from `NOT_COVERED` and from the "Not covered" comment.
3. Update the test: NOT_COVERED is now only `ev-s-invite-oneoff`, and the ev-s-picker-dj case shows the three names after its taps. If the flag or role setup in the test stops the list from showing, fix the test setup only, never app code.

## Inventory first
Write INVENTORY.md in the PR body (not a repo file) before changing anything: each item above with file:line in current main, marked present or GAP, with a coverage count (N of M already present).

## Done
CI green. PR body from the template. Push early.
