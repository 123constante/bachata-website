# Handover: match-selling fix G (ended-event night price is view-only)

Changed (flag organiserMatchSelling on only): PriceSheet.tsx gets optional `readOnlyOver`; in states tickets and door it shows the date, one line (`V2.priceSheet.matchOver`), the prices as readOnly inputs, and only the sheet's Close. Link, noStripe, noTickets, loading are unchanged. Flag off is untouched.

Predicate source: `eventLock(s.lifecycle_status) !== null` imported from `shared/eventState.ts`, the same test TicketList uses. Not copied.

Limit: a past NIGHT of a still-live event is NOT covered here; the server already refuses it as night_past with a plain line.

Tests: matchSellingPrice.test.tsx matrix (live/ended/archived x flag on/off, plus door). The matrix drives PriceSheet props with the shared eventLock predicate; NightPriceSheetInner wiring itself is not rendered in a test.
