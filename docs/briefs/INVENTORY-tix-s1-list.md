# INVENTORY: tickets list (slice 1, B1)

Today's list = TicketsV2 `TicketsView` (src/modules/organiser/p3/v2/TicketsV2.tsx) and the waysIn variants; new list = tickets3/TicketList.tsx.

| # | Item | Source | New list |
|---|------|--------|----------|
| 1 | Ticket name | TicketsV2.tsx:92 | covered |
| 2 | Price / Free | TicketsV2.tsx:141 ticketLine | covered |
| 3 | Price step "until X, then Y" | TicketsV2.tsx:141-149 | GAP (B2 editor shows steps) |
| 4 | Early bird pill + "now/after" price | TicketsV2.tsx:95, earlyBird.ts:19 | covered as "N left at this price" |
| 5 | Sold count | TicketsV2.tsx:96 | covered ("N of M sold") |
| 6 | Revenue per ticket (pence) | TicketsV2.tsx:96 | dropped on purpose (no money on list) |
| 7 | Per-date sold counts (weekly) | TicketsV2.tsx:97-103 | GAP (B2) |
| 8 | Status word | ticketStatus.ts:15 (one map) | covered |
| 9 | Sale window open/close | TicketType salesOpenAt/CloseAt (ticketModel.ts:198) | covered |
| 10 | Closed tickets hidden in V2 | TicketsV2.tsx:222 | changed: shown as Ended |
| 11 | Add a ticket | TicketsV2.tsx:105 | covered (goes to stub) |
| 12 | Tap card opens sheet | TicketsV2.tsx:273 openTicket | GAP: goes to stub until B2 |
| 13 | Pay-at-door / link / Stripe connect / ways in | TicketsV2.tsx:111-125 | GAP (other jobs, other screens) |
| 14 | Empty state | TicketsV2.tsx:90 | covered |
| 15 | Loading / error | WorkspaceGate, tk-loading | covered (skeleton, Retry) |
| 16 | Buyer page ticket rows | public event page | out of scope (buyer side) |

Coverage: 16 items, 9 covered, 1 changed, 1 dropped on purpose, 5 gaps (3, 7, 12, 13, 16).
