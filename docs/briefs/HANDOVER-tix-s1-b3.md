# HANDOVER: tix s1 B3 (payments card in the ticket editor)

Done: payments card (`tix3-pay`) above Name in `TicketEditor.tsx`; `holdOnSale` in `writeTicket`; CSS from the mockup; 13 new tests (all fail without the change); INVENTORY updated (36 items, 20 covered, 8 gaps).
Left: 390x844 browser walk and prod-shape survey (owner side); PR opened by the owner window (cloud session has plain git only).
Notes: "Saved as Not on sale" under Save shows for a NEW ticket only (an existing ticket's status is never changed). Role comes from useP3Home (organiser role), passed as `role`.
tsc run on HEAD: 0 errors in branch files. tickets3 tests: 103 passed. check:mojibake clean.
Not verified: phone walk, real data shapes, CI jobs, preview URL.

## Fix round 1 (review 2761-r1)
Done: live event + not connected + NEW paid ticket => Save blocked before any write with PAY_BLOCK_LIVE, typed input kept; not-live keeps the hold (saved as Not on sale, hold notice). holdOnSale DELETED from writeTicket (redundant: `!seriesLive` already drafts) and its call site. Unused OPEN_STRIPE_LABEL import removed. Partly set up Stripe (state `started`) shows "Finish connecting payments"; `waiting` keeps "Stripe is checking your details". INVENTORY re-checked (37 items, 22 covered, 8 gaps). Admin ticket form: none (per brief).
Tests: 2 new tests fail on the unfixed code (confirmed), pass on the fix; hold tests now use seriesLive false.
Not verified: 390x844 phone walk, real data shapes, CI jobs, preview URL.
