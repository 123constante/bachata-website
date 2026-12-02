# HANDOVER: tix s1 B3 (payments card in the ticket editor)

Done: payments card (`tix3-pay`) above Name in `TicketEditor.tsx`; `holdOnSale` in `writeTicket`; CSS from the mockup; 13 new tests (all fail without the change); INVENTORY updated (36 items, 20 covered, 8 gaps).
Left: 390x844 browser walk and prod-shape survey (owner side); PR opened by the owner window (cloud session has plain git only).
Notes: "Saved as Not on sale" under Save shows for a NEW ticket only (an existing ticket's status is never changed). Role comes from useP3Home (organiser role), passed as `role`.
tsc run on HEAD: 0 errors in branch files. tickets3 tests: 103 passed. check:mojibake clean.
Not verified: phone walk, real data shapes, CI jobs, preview URL.
