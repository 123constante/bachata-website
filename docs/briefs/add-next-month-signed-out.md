# Brief: fix(organiser): Add next month keeps the sheet when signed out while saving (P527)
Brief-version: 2
Branch: claude/add-next-month-signed-out
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 20 lines
Design: none (db/docs/ci)

## Goal
Signed out while saving: the sheet stays open with the signed-out line and "Sign in again". Today the whole sheet is replaced by "We couldn't load this event". No new copy, no layout change.

## What main lacks
- extends: add() re-reads the course after a signed-out refusal, the read fails and replaces the sheet with the load error; skip the re-read for signedOut -- grep: signedOut

## Files
- src/modules/organiser/p3/screens/AddMonthSheet.tsx
- src/modules/organiser/p3/screens/__tests__/addMonth.screen.test.tsx

## What to build
0. Write INVENTORY.md first (in the PR body, not committed): every refusal state of this sheet (each MonthFailure kind) with its line, button and re-read behaviour, file:line cited, GAPs listed. Admin app and public page have no part in this sheet; say so. End with the coverage count (states covered / total).
1. Test first: the save is refused with `permission_denied: authentication_required` AND every later `admin_event_workspace_p5` read also returns an error (signed out means the read is refused too). Expect the sheet still open, the signed-out line, the `p3-month-signin` button, typed date/count/skips kept, and no "We couldn't load this event". Run it against the unfixed code and see it fail.
2. Fix in add() only: skip the `qc.refetchQueries` re-read for `signedOut`, as for `offline`. Keep the re-read for every other refusal.
3. The existing test table "nothing added, typed input kept, course re-read first" includes the signed-out case: change its read-count expectation for signed out only. Do not weaken the other rows.
4. Check no other path re-reads the course on this refusal (useSendPlan / send in data/dates). If one does and the new test still fails, fix it only if it is in the Files list, else stop and say so at the top of the PR body.
5. Files over 2 KB go through scripts/safe-edit.py. Run your own tests.

## Do NOT touch
monthFailure, monthProblem, copy strings, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
