# BRIEF: fix red CI on PR 3534 (lead/follow card)
Brief-version: 2

Size: 5 files, 40 lines
Lane: careful. Branch: claude/ticket-role-card (existing PR 3534: push to its branch, no new PR). Repo 123constante/bachata-website.
Design: none (no screen change; the approved mockup is FROZEN, so no copy, CSS or layout change)

## Goal
CI on head b5289aaf6 is red for three test/guard reasons. Fix them without changing what the card shows. The red `gate` check is the missing review label: ignore it.

## What main lacks
- Isolation seams -- grep: src/lib/trackAuthStep.ts in scripts/dancer-area-isolation-allowlist.json
- S3 exemption -- grep: TicketRoleCard.tsx in tests/client/dancerAppReviewFixes.test.ts

## Files
- scripts/dancer-area-isolation-allowlist.json (edit)
- tests/client/dancerAppReviewFixes.test.ts (edit)
- src/modules/dancer-app/screens/tickets/__tests__/TicketRoleCard.test.tsx (edit)
- docs/handover/ticket-role-card-pr3534.md (delete)

## What to build
STEP 0, inventory first: nothing new is drawn or built, so write a short INVENTORY.md section in your done message (not a repo file): each red check, its cause file:line, any GAP. End with a coverage count (fixed / listed).

1. dancer-area-isolation: add `src/lib/trackAuthStep.ts`, `src/lib/__tests__/trackAuthStep.contract.test.ts` and `scripts/check-lazy-route-css.mjs` to `seams` in the allowlist.
2. unit-shard 1/4, `S3: "Saved" is in no dancer-app copy` reports 2 hits, both in TicketRoleCard.tsx (`'Saved to your dancer profile.'` and `saved: 'Saved'`). The owner-approved copy stays. In the test, exempt exactly those two lines in exactly that file, next to the D119 exemption, with a one-line comment. Every other "Saved" must still fail.
3. unit-shard 4/4, `TicketRoleCard: when it shows > shows for ticket view none`: card is null in CI. Find the cause, then fix the test so it waits for the card (for example `await screen.findByTestId('tickets-role-card')`). The "no card" cases must not pass only because the profile read has not finished yet: check that each waits for the read, and fix any that does not.
4. Delete docs/handover/ticket-role-card-pr3534.md (its text is already in the PR body).
5. Run: the two test files, `node scripts/check-dancer-area-isolation.mjs` (or the script the workflow runs), and tsc. Push in one commit ending with the worker-done mark.

## Do not touch
TicketRoleCard.tsx, ticketRole.css, TicketsScreen.tsx, any switch. Never merge or approve.
