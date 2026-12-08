# Fix PR #2936: the rate list must show on live, where "going" is off

Branch: `claude/dancer-rate-list-s4a` (PR #2936, head c3af27dbf355813784cff82becb4406deada0f29). Push to that branch.

Size: 5 files, 150 lines

## What main lacks

The rate list is wired only into the going view in `src/modules/dancer-app/screens/nights/NightsScreen.tsx`.
On production `GOING_CHECKIN_ENABLED` is false (`src/lib/goingCheckin.ts`), so `/app/nights` renders `NightsOff.tsx`,
which has no rate list. With the rate switch on, a real dancer would still see only "No nights to show yet."

## Do

1. In `NightsOff.tsx`, when `DANCER_RATE_ENABLED()` is true, render the lazy `RateList` below the party card
   with `hasPast={false}`, in place of the `nights-empty` EmptyState. Switch off: output unchanged.
2. `NightsOff` must still make no going RPC and load no going module (read the comment at the top of the file
   and the tests that guard it).
3. Declare the lazy import once and share it; do not make a second chunk.
4. Tests in `src/modules/dancer-app/screens/__tests__/dancerRateList.test.tsx`: with going off, switch on shows the list
   and not `nights-empty`; switch off shows `nights-empty` and no list; no `get_my_going_v1` call in either.
5. Punctuation rule: no raw curly quotes, dashes, ellipsis or middle dot in any file under `src/modules/dancer-app`.

6. From review `docs/review/2936-r1.md` (branch `claude/review-2936-r1`), same push:
   - N1: when a save succeeds, drop that person's held answer for the series BEFORE the late-reply return; then guard the painting.
   - N2: remove the `clearPendingLevelRating()` call on hold: the list never stashes that slot, so it can delete another vote.
   - N5: if the profile read fails, show the load error with "Try again", not "Add your city to see events.".
   - N3: tests: replace the account-switch test with one that changes the user while the tree stays mounted; add one
     each for signed out (no write), view-only (no write), and N1, N2, N5.

## Files

- src/modules/dancer-app/screens/nights/NightsOff.tsx
- src/modules/dancer-app/screens/nights/RateList.tsx
- src/modules/dancer-app/screens/nights/NightsScreen.tsx
- src/modules/dancer-app/screens/__tests__/dancerRateList.test.tsx
- docs/handover/dancer-rate-list-INVENTORY.md

Run the tests you touch and the dancer-app tests before pushing. Never skip git hooks. Do not merge or approve.
Stop after the push and report.

## Design

Owner-picked design (mockup v9, owner said "Build this: Pro"): https://claude.ai/artifact/HbNTNk1JSqN2q1BUQNj45g . Nights shows the intro card and the list; look values are in `docs/briefs/BRIEF-dancer-rate-list-s4a.md`.
