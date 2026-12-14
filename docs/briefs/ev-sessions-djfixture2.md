# ev-sessions: DJ picker fixture case shows all three DJs (test page only)

Size: 2 files, 10 lines
Design: frozen ev-sessions mockup, case ev-s-picker-dj: rows "DJ Leo", "DJ Mia", "DJ Sam", all three.

Never run `gh api`. Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Work on the existing branch claude/ev-sessions-djfixture (open PR #3208), on top of its head 8f13dcb56. Do not start over.

## What the branch lacks
- extends: the seeded browse row "DJ Leo" has id `fx-p-leo`, the same as the DJ already on the Social session, so `PeoplePickerScreen.tsx` hides it and only two rows show -- grep: fx-p-leo

## Files
- `src/modules/organiser/p3/r4/__fixtures__/eventSessionInviteFixture.ts`
- `src/modules/organiser/p3/r4/__fixtures__/__tests__/eventSessionInviteFixture.test.tsx`

## Changes
1. In `seedInvite`, give the browse row "DJ Leo" an id no seeded session uses (for example `fx-p-dj-leo`).
2. In the test, check "DJ Leo", "DJ Mia" and "DJ Sam" inside the element with test id `people-picker`, not the whole page (the session sheet behind also says "DJ Leo"). It must fail with the old id. Never change app code.

## Done
CI green. Push early.
