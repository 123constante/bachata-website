# refunds-list-cap: every cancelled date gets its refund button on the tickets list

Branch: `claude/refunds-list-cap` from main. Model: Sonnet. One PR.
Size: 4 files, 60 lines
Design: no visual change except one fallback line (below). Follow-up to website#3236; review M1, L3, L5.

Never run `gh api`. Do not edit `v2/EditorV2.tsx` or `v2/V2Sheet.tsx`. Flag `organiserRefundOnList` stays as it is.

## Fix (files under `src/modules/organiser/p3/`)
1. M1: `r4/r4RefundModel.ts` `cancelledNightsOf` caps at `REFUND_MAX_NIGHTS = 3`, so the tickets list shows no button
   for a 4th cancelled date and says nothing. Give it an optional third argument `max` (default 3, so the event page
   is unchanged). `tickets3/TicketList.tsx` passes 60. Each date is one summary read; that is accepted.
2. L5: `tickets3/TicketListRefunds.tsx`: the opened refund page can be blank. When the block has nothing to show and
   is not loading, show "Nothing to refund for this date." under the Back control, same small-line style as the rows.
   A read error keeps its existing error and Retry.
3. L3: `tickets3/__tests__/ticketListRefunds.test.tsx`: assert the arguments of the `ticket-refund-night` call, and
   make the mock response the real shape the function returns (read the caller code).

Money behaviour is NOT to change: no edit to `refundNight`, `refundOneOrder`, their arguments, RPCs or
`R4NightRefund`'s money handling. No server change.

## Tests (Vitest)
Five cancelled dates with orders: list shows five buttons; event page still shows three (existing matrix test passes
unchanged). Empty opened block shows the fallback line.
