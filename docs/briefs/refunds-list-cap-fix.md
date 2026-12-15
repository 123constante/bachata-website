# refunds-list-cap fix round 1 (website#3243 review FAIL at 58b56d97f)

Branch: `claude/refunds-list-cap` (exists, PR 3243 open; add commits, no new PR). Model: Sonnet.
Size: 3 files, 40 lines
Design: no visual change; "Nothing to refund for this date." must appear only when no refund block is drawn.

Never run `gh api`. No edit to money calls, `R4NightRefund.tsx`, RPCs or server code. Keep the existing PR body text.

## Fix (under `src/modules/organiser/p3/`)
1. `tickets3/TicketListRefunds.tsx`, `TicketListRefundDate`: `R4NightRefund` also draws `fallback` UNDER a paid block
   when `freeOrdersToEnd > 0`, so the line shows beside the Refund all button. Pass the fallback only when
   `settled && !refundBlockOf(sum.data)` (`refundBlockOf` is in `r4/r4RefundModel.ts`).
2. `tickets3/__tests__/ticketListRefunds.test.tsx`:
   - add the missing assertion after the confirm tap in the refund-all test: `h.invoke` was called with
     `'ticket-refund-night'` and the exact body (series, occurrence `fut`, expected_pence, expected_orders). Take the
     values from the fixtures, check the key names against the caller code.
   - new test: opened date with paid orders AND free_orders_to_end > 0 shows the refund block and NOT
     `tix3-refund-nothing` (must fail on the current head).
3. `tickets3/TicketList.tsx`: move `REFUND_LIST_MAX_NIGHTS` and its comment below all the imports.
4. Fix `docs/handover/refunds-list-cap.md` to say what is really asserted.
