# HANDOVER: tix s1 B4a (sale dates in the ticket editor)

Done: `tix3-sd` row in TicketEditor (collapsed "Add sale dates", two datetime-local fields + Clear, owner only, manager read-only line, closed-window line, validation before write, server invalid_sales_window mapped); writeTicket takes salesOpenAt/salesCloseAt (undefined = keep, null = clear; dates count as a change only when the instant differs); draft keeps typed dates (old drafts restore); CSS from mockup; 16 new tests; INVENTORY updated (37 items, 25 covered, 5 gaps).
Left: 390x844 phone walk, prod-shape survey, PR opened by the owner window (cloud session has plain git only).
Notes: role gate is canSetUpPayouts(role) (same prop as payments card); an unknown role is treated as not owner.
tsc run on bd742d1: 0 errors in branch files. Full p3 vitest: 281 files passed. check:mojibake clean.
Not verified: phone walk, real data shapes, CI jobs, preview URL, pre-push script.
