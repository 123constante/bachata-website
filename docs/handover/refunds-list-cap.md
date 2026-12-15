# refunds-list-cap handover
Done: cancelledNightsOf `max` arg (default 3); TicketList passes 60 (constant now below the imports). The opened refund page shows "Nothing to refund for this date." only once the read has answered AND no refund block is drawn (`refundBlockOf` is null), so it never sits beside Refund all when free orders remain.
Asserted in ticketListRefunds.test.tsx: refund all calls `ticket-refund-night` with series s1, occurrence fut, expected_pence 12000, expected_orders 9; five cancelled dates give five buttons; an empty opened date shows the nothing line; paid orders plus free_orders_to_end > 0 shows the block and not the nothing line.
Left: owner phone walk at 390x844 (not done here, no prod data walk).
Verified: vitest p3/tickets3 + r4, tsc, check:mojibake (see the final commit).
