# Brief: fix the flaky "no bar" case in ticketLeadPage.matrix (P591)
Brief-version: 2
Branch: claude/flaky-bar-test-s1
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 1 file, 40 lines
Design: none (db/docs/ci)

## Goal
`tests/client/ticketLeadPage.matrix.test.tsx`, case "quick actions row (flag eventSheetBar) x ticket shape > no ticket link and no in-site ticketing: no bar" (about line 454), reads barKinds() straight after waiting only on rowLabels(). It sometimes still sees the placeholder and turns a PR red (seen on website#3569: "expected [ placeholder ] to deeply equal []"). Make the test wait for the settled bar. Test-only change.

## What main lacks
- extends: the case does not wait for the bar placeholder to go -- grep: barKinds

## Files
- tests/client/ticketLeadPage.matrix.test.tsx

## What to build
0. Inventory first: no INVENTORY.md applies (one test file). Read the case, barKinds() and rowLabels().
1. Wait until the placeholder is gone (waitFor on the final barKinds() value, or an existing settled signal). Check other cases in the same file for the same race and fix them the same way.
2. Do not loosen any assertion: the case must still fail if a bar is rendered. Prove it once by a temporary local edit, then revert. Run the file 10 times and report the results.

Six situations: none (test-only change, no screen and no save)

## Do NOT touch
src/**, workflows, .env*, any other file.

## Done when
One push; PR body has "## Verified" and "## Not verified"; tests green; last commit subject ends with the [worker-done ...] marker.
