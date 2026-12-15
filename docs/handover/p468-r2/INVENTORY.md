# P468 r2 inventory: tickets list empty area

Files: `src/modules/organiser/p3/tickets3/TicketList.tsx` (TL), `TicketListRefunds.tsx` (TLR). Line numbers at 9af9590a9.

| # | State | Where | Before (9af9590a9) | After r2 |
|---|-------|-------|--------------------|----------|
| 1 | Types loading | TL:61-64, TL:132-135 (MatchStates) | skeleton / KitLoading, no line | same |
| 2 | Types read error | TL:65-70, TL:136 | error card / StateBlock | same |
| 3 | Ready, rows > 0 | TL:76 | cards, no line | same |
| 4 | Ready, 0 rows, no refund nights (flag off or none cancelled) | TL:73 | invite line | same |
| 5 | Ready, 0 rows, refund nights, summaries still waiting | TLR:45 | nothing (line hidden by TL:73) | nothing (no flash) |
| 6 | Ready, 0 rows, refund nights, a read error | TLR:48-53 | error line, no invite | same |
| 7 | Ready, 0 rows, refund nights, orders to refund | TLR:55-63 | rows, no invite | same |
| 8 | Ready, 0 rows, refund nights, zero orders to refund | TLR:45 | **GAP: nothing at all** | invite line via `empty` |
| 9 | Ready, 0 rows, refund nights, manager (`not_allowed`) | TLR:43-45 | **GAP: nothing at all** | invite line via `empty` |
| 10 | Ready, 0 rows, every date cancelled (`cancelledAll`) | TL:73, TL:138 | no line, hint shown | same (no `empty` passed) |
| 11 | Ready, 0 rows, event over / locked (`readOnly`) | TL:74 | "This event had no tickets." | same (no `empty` passed, TL keeps its read-only line) |
| 12 | Opened refund date (router state) | TL:144 | TicketListRefundDate | same |

GAPs: #8, #9 (fault in review: series with no ticket types, one cancelled date with no orders, other dates on).

Coverage: covered 12 of 12.
