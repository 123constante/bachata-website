# Fix PR #2936 r2: make the account-switch tests able to fail

Branch: `claude/dancer-rate-list-s4a` (PR #2936, head 76a6b8ddbc6210361f19f8666612a4fb09bd614e). Push to that branch.

Size: 2 files, 15 lines

## What main lacks

Review `docs/review/2936-r2.md` (branch `claude/review-2936-r2`) blocks on tests only. In
`dancerRateList.test.tsx`, `switchUser` updates the profile cache in a sync `act()`, so the list has not
re-rendered when the save reply arrives. The N1 test and both account-switch tests therefore pass with the fix reverted.

## Do

1. In each of the three tests that call `switchUser(view);`, add right after it:
   `await act(async () => { await new Promise((r) => setTimeout(r, 20)); });`
2. Prove the N1 test can fail: temporarily move `dropHeld` in `RateList.tsx` back below the late-reply return,
   run the test file, see the N1 test fail, then restore the file. Do not commit that change. Report the result.
3. Comment only, no code change: the header of `NightsOff.tsx` names `NightsRoute.tsx`, which does not exist.
   Point it at `NightsScreen.tsx`.

## Files

- src/modules/dancer-app/screens/__tests__/dancerRateList.test.tsx
- src/modules/dancer-app/screens/nights/NightsOff.tsx

Punctuation rule: no raw curly quotes, dashes, ellipsis or middle dot in any file under `src/modules/dancer-app`.
Run the test file and the dancer-app tests before pushing. Never skip git hooks. Do not merge or approve.
Stop after the push and report.
