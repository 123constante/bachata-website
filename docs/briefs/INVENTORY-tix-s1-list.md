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

## Fix round 1 re-check (fields, states and options, with file:line)

Sources re-read this round: Website TicketsV2 (src/modules/organiser/p3/v2/TicketsV2.tsx), public buyer page (src/modules/event-page/bento/StickyTicketButton.tsx, EventStickyActionBar.tsx). The admin app repo (bachata-admin-11april) is NOT in this sandbox, so the admin list was not re-read (see Not verified).

| # | Item | Source | New list |
|---|------|--------|----------|
| 17 | Early tier open: first part of the line is the EARLY price, not the base | TicketsV2.tsx:106 (`t.early ? t.early.price : t.line`), earlyBird.ts:19 | covered (fix round 1, item 2) |
| 18 | Reason for a non-On-sale word shown as text, not hover only | ticketStatus.ts:15-19 reason | covered (own visible line, item 3) |
| 19 | Ended ticket: "sales closed <date>" instead of the window | TicketType.salesCloseAt (ticketModel.ts:198) | covered (item 3) |
| 20 | Sales unknown (summary failed): no "0 of M sold" | TicketsV2.tsx:200 (`?? 0`, shows 0 sold) | changed: says "M tickets" (item 5) |
| 21 | Free ticket count word | TicketsV2.tsx:107 says "sold" | changed: "reserved" for free (item 6) |
| 22 | Recurring: two rows with the same name tell apart by date | TicketsV2.tsx:209 occurrenceId, ws.dates | covered (date in the line, item 7) |
| 23 | One-off whose only date is cancelled | EventPage.tsx:266 lifecycle_status cancelled | covered: reads Ended via the shared map (item 7) |
| 24 | Manager sees no money | useSeriesTypes(..., money=false) | covered (tested, item 8) |
| 25 | Switch off: route is TicketsV2 | P3Routes.tsx tickets route | covered (real render test, item 8) |
| 26 | Buyer page ticket rows / sold-out button | StickyTicketButton.tsx | out of scope (buyer side; words come from the same map) |

Coverage: 26 items, 16 covered (1, 2, 4, 5, 8, 9, 11, 14, 15, 17, 18, 19, 22, 23, 24, 25), 3 changed (10, 20, 21), 1 dropped on purpose (6), 6 gaps/out of scope (3, 7, 12, 13, 16, 26).
Count check: covered 16 + changed 3 + dropped 1 + gaps/out-of-scope 6 = 26.
