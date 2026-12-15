# match-selling-sold: the Sold pop-up (owner and manager)

Branch: `claude/match-selling-sold` from main. Model: Sonnet. One PR.
Size: 5 files, 400 lines
Design: https://claude.ai/artifact/RCiJEsLajfcnwbQVVro6xJ (tap the "Sold" square; exact CSS, sizes and text are in the spec files below)

## Inventory first
Before code, write `docs/briefs/match-selling-sold/INVENTORY.md`: every field, button, state and role below, with the existing read/RPC that feeds it (file:line), GAPs listed, then a coverage count.

## Spec
`git fetch origin brief/match-selling-sold`, then `git show origin/brief/match-selling-sold:docs/design/match-selling/<file>`:
`sold-owner-SPEC.md`, `sold-team-SPEC.md`, `sold-none-SPEC.md`, `sold-report-SPEC.md` (read only from the `div.scrim` / `div.sheet` lines down; above them is the page behind), and `sold-mockup-js-SPEC.md` (the mockup's own markup).

## Switch
New flag `organiserMatchSelling`, off. Add exactly this line after `organiserReviewMatch` in `src/lib/featureFlags.ts` (other PRs add the identical line):
`  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',`
Flag off = exactly as today (Sold square opens the tickets page).

## Change (paths under `src/modules/organiser/p3/`)
New `v2/SoldSheet.tsx`; `v2/EditorV2.tsx` opens it from the Sold square (today `onOpenSold={... goTickets}`) when the flag is on; styles in an existing v2 css file.

Owner (`canRefund(role)` true):
- Two tiles "Sold" and "Money". Button "Scan tickets at the door" (existing door route `events/:seriesId/door`).
- Tonight only: "See who is in" (In / Still to arrive + names) ONLY if an existing read gives check-in state; otherwise leave it out and say so.
- "Sales report and guest list": inside the same pop-up with Back: per ticket "N sold, N refunded, N left of N", "Taken, Refunded, Net", "N of N checked in", "Download guest list" (reuse the download in `tickets/SalesReport.tsx`; no emails in the file).
- Search "Find a buyer by name"; rows "Name / N tickets"; 50 at a time with "Show N more buyers"; "No buyer with that name."
- Tap a buyer: the existing refund pop-up (`tickets/RefundSheet.tsx`). Do not rebuild refunds.

Manager / team (`canRefund` false): one "Sold" tile, scan button, rows "Order XXXXXXXX / N tickets" (`ticket_order_statuses_for_organiser_v1`, code from `shortRef`), line "Ticket counts only. The owner sees sales and refunds." NO money anywhere, no names.

Nothing sold: single "0 Sold" tile per spec.

NOT included: the reminder switch / "Reminder sent" box in the mockup.

## Real data traps (must be right)
- Weekly events: the counts are for the picked night. The square today counts night-tied ticket types only (EditorV2 ~138-142); use `ticket_sales_summary_v2` `nights[]` so the square and the pop-up always agree.
- Orders can exceed 100 rows (API cap): page them.
- Loading, error (with Try again) and refunded/part-refunded orders all handled. A typed search or refund amount is never lost on an error.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No real Stripe. No new screens, no new test pages.
One vitest file: flag on/off, owner vs manager, zero sold.

## Report
PR body from the template, with "Verified on real data", and anything left out with why.
