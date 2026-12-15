# INVENTORY: tickets list + a cancelled date's refunds (refunds-on-list)

Brief: `docs/briefs/refunds-on-list.md` (branch `brief/refunds-on-list`). Previous inventory (refunds-on-night)
is in git history of this file (#3227).

Sources: Website = this repo after this PR. Admin app (`bachata-admin-11april`) was **not available** to this
worker (repo out of scope for the session), so no admin file:line is given; the admin side is the RPC
`organiser_night_refund_summary_v1` and the edge fn `ticket-refund-night` (named in `door/refundData.ts:5`).
Public page: the event page cannot open a past cancelled date (the brief's gap), so it shows no refund.

## Tickets list (`src/modules/organiser/p3/tickets3/TicketList.tsx`, route `events/:seriesId/tickets`)

| Field / state / option | Where | Status |
|---|---|---|
| Back link "&larr; Back" to the event | TicketList.tsx:50 | kept |
| Title "Tickets", series name | TicketList.tsx:51-52 | kept |
| Notice after save/remove (router state, shown once) | TicketList.tsx:55, 108-111 | kept |
| State hint (event over / every date cancelled) | TicketList.tsx:56, 136-138 | kept |
| Loading skeleton | TicketList.tsx:58, 131 (match-states kit) | kept |
| Load error + Retry | TicketList.tsx:62, 132 | kept |
| Empty: "No tickets yet..." / "This event had no tickets." | TicketList.tsx:70 | kept |
| Card: name, status pill, sold line, reason | TicketList.tsx:76-78 | kept |
| Card opens editor (not read-only) | TicketList.tsx:83 | kept |
| Add a ticket (not ended, not all cancelled) | TicketList.tsx:86 | kept |
| See who bought (ended) | TicketList.tsx:87 | kept |
| **Refund row per cancelled date** (date, "This date is cancelled", button "N orders to refund, &pound;X") | TicketListRefunds.tsx:57-62, slot at TicketList.tsx:85 | changed (new, flag `organiserRefundOnList`) |
| Refund rows: manager / zero to refund / loading = nothing | TicketListRefunds.tsx:43-46 | changed (new) |
| Refund rows: read error = one line + "Try again" | TicketListRefunds.tsx:49 | changed (new) |
| Open date's refund block, same route (router state `tix3Refund`), Back + phone Back | TicketList.tsx:112-122, 140; TicketListRefunds.tsx:69-80 | changed (new) |

## A cancelled date's refunds (`r4/R4NightRefund.tsx` look="night", unchanged by this PR)

| Field / state | Where | Status |
|---|---|---|
| Read `organiser_night_refund_summary_v1`, key `refundKeys.night` | R4NightRefund.tsx:32-37; door/refundData.ts:48-54 | kept (list reuses same fn + key) |
| Error line + Try again | R4NightRefund.tsx:45 | kept |
| Line "N orders to refund, &pound;X" / "Nothing left to refund." / "No paid tickets to refund." | r4RefundModel.ts:76 | kept |
| Refund all &pound;X + confirm sheet | R4NightRefund.tsx:124-127, 107-115 | kept |
| Per-order row: name, tickets, amount, Refund / Refunded, mixed-nights note | R4NightRefund.tsx:129-141 | kept |
| Foot "All N (paid) orders show here." | R4NightRefund.tsx:144 | kept |
| Done / partial / changed / unsure / not configured messages | r4RefundModel.ts:54-71 | kept |
| Money calls `refundNight` / `refundOneOrder` | door/refundData.ts:60 | kept (no edit) |
| Which dates: cancelled, 28-day lookback, nearest 3 | r4RefundModel.ts:13-35 | kept |

## GAPs

- GAP: a series with more than 3 cancelled dates in the lookback lists only the nearest 3 (`REFUND_MAX_NIGHTS`).
  Prod: 1 series has 41 cancelled dates in the lookback. Kept as is (one read per date); not changed by this brief.
- GAP: admin app file:lines not inventoried (repo not reachable from this worker).
- GAP: a cancelled date older than 28 days has no refund row anywhere (lookback kept).

## Coverage

kept 21 / changed 4 / missing 0 (3 GAPs noted above, all pre-existing limits).
