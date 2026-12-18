# Inventory: price-tier-time fix (7 items, 7 covered)
1. WaysInSummary.tsx:6,64-65 lastEarlyMoment -> instantToBird(...).until; comment fixed; waysInSummary.test.tsx 18:00 + 23:59 cases
2. ticketSheet.test.tsx writeTicket + EarlyBirds cards: Date faked to 2026-12-18
3. ticketSheet.test.tsx "live early bird" taps Done and asserts; new live-step removal test
4. knip: export removed from WHOLE_DAY, clockWords, dayWords (EarlyBirds.tsx), birdLocks (TicketSheetV2.tsx)
5. Tests, tsc, knip run; this handover
