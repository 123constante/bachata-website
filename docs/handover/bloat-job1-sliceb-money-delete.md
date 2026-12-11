# Handover: bloat job 1, slice B (delete 6 unreachable money-class files)

Done: deleted PromoCodes.tsx, usePublicPromoCodes.ts, StickyTicketButton.tsx, EventTicketsSection.tsx, components/TicketCard.tsx, p3/dash/DashView.tsx. Tests trimmed. money-set.json and tests/automationMoney.test.ts untouched. No importer of the six basenames remains in code (only docs/comments and the money-set glob pins).
Left: open the PR (the worker could not: gh pr/api is barred). Use the body below.

## PR body (paste)
## Verified on real data
- Shapes surveyed: n/a, deletion only; no data read or written.
- Checks run: tsc -p tsconfig.app.json (0 errors except pre-existing app/routes `+types` generated-module errors); full `npx vitest run`: 37553 passed, 17 failed, all in tests that need a live DB or the sandbox (eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup contract tests; integrityCouldNotRun), none touching the deleted files; automationMoney.test.ts 82 passed; check-dancer-area-isolation OK; check:mojibake clean.
- NOT verified: `npm run lint` chain vs main; the 17 failures were not re-run on main to confirm they fail there too; the CI integrity job.
## Phone QA
- Sizes checked: none, no screen changed.
- Walked: nothing; the six files had no production importer.
- Not verified: no browser walk.

Owner clicked slice B and "Build this: Pro" on 2026-12-11. rpc `get_public_promo_codes` now has no caller; nothing dropped.
pageReachability non-vacuity check lost its real-repo positive (PromoCodes); fixture tests still prove the detector, and the test passes.

Cut test cases (all reason "renders DashView"):
- dashScreens.test.tsx: `%s never draws a zero...` (each shape), 2, 2b, 3, 6, 7, 8, 9, loading..., error: retry present, review-fixes 1, 1b, 4.
- shareLinks.test.tsx: hero night with a link; hero night without a link; Tell your group is disabled without a page link (describe "share UI").
- slice2Home.matrix.test.tsx: `$clock / $amt / $seat / $shape` matrix.
Kept: model/pure cases, share link builders, homeClock, compare, reads.
