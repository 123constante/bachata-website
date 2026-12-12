# Brief: fix one test on PR #3079 (review r1 FAIL)

Branch: `claude/new-night-diffs3` (exists, head 6328786b). Work on it; do not rebase or change app code. Review: branch `claude/review-3079-r1`, file `docs/review/3079-r1.md`.

Size: 1 file, 30 lines

One file: `src/modules/organiser/p3/new/__tests__/newNightSheetsD.test.tsx`.

1. The test "remove, retype the same link, Close adds it again" passes without the `tried.current = ''` reset in `remove()` (sheetsD.tsx), because it reopens the sheet midway. Rewrite it so all steps happen on ONE open sheet: type the link, tap Close (added, sheet stays open); tap Remove; retype the same link; tap Close; assert the link is added again and not lost.
2. Prove it: delete the reset line locally, run the test, see it FAIL; restore the line, see it PASS. Do not commit the deletion. State both results in the PR body "Checks run" line.
3. First background-tap test says "and close" but the sheet correctly stays open after adding: rename it and assert the sheet is still open.

Run `vitest run src/modules/organiser/p3/new`. No other change.
