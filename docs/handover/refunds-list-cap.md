# refunds-list-cap handover
Done: cancelledNightsOf `max` arg (default 3); TicketList passes 60; opened refund page shows "Nothing to refund for this date." once the read has answered with no block; ticketListRefunds test asserts ticket-refund-night args, real response shape, five-dates and empty-block cases.
Left: owner phone walk at 390x844 (not done here, no prod data walk).
Verified: vitest p3/tickets3 + r4 pass; check:mojibake clean. tsc: no errors in r4/tickets3 files (run may have hit timeout).
