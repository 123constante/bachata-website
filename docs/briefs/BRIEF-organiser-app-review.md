# Review: organiser app, job C (website PR #3950)

Read-only, DEEP review (money: refunds; stop sales). Do not change product code.

## Scope
Branch `claude/organiser-app`, head `db9b21f51e33b55946fa3eef57adf498e5187b13`.
Only the lines changed since the last review: `git diff 4ad1677a9..db9b21f5 -- src`.
Jobs A and B (up to 4ad1677a9) already passed review.

Read `docs/handover/organiser-app-c.md` for what the job says it did.

## Look hardest at
- `p3/r4/R4NightRefund.tsx` (look "app"): refund block. Wrong amount, wrong orders, second tap, lost reply, reload, manager or door helper seeing money totals.
- `p3/tickets/TicketsEntry.tsx`, `model.ts`, `tickets/ticketModel.ts`: the real shape of `ticket_types_manage_v1`, stop sales, sale close dates.
- `p3/data/home.ts`, `dash/pastNights.ts`, `shared/homeModel.ts`, `lib/londonDate.ts`: running and cancelled festivals, nights past midnight.
- `lib/accountRouting.ts`: who lands where.
- Does `r4.css` / `orgApp.css` change anything outside the organiser app.

## Rules
A finding that blocks needs proof from current code or a command you ran. Small nits are a follow-up, not a block.

## Deliverable
Write `docs/reviews/review-3950-r1.md` on your branch. It must contain a line `Verdict: PASS`, `Verdict: PASS WITH NITS` or `Verdict: BLOCK`, and the reviewed head sha `db9b21f51e33b55946fa3eef57adf498e5187b13`.
