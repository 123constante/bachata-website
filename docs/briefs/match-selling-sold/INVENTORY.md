# Inventory: Sold pop-up

| Item | Fed by | Status |
|---|---|---|
| Sold tile (per night) | `ticket_sales_summary_v2` nights[] via `soldForNight` (SoldSheet.tsx) | built; square uses same fn |
| Money tile (owner) | summary `grossPence` | built; shown only when every night's sales are on night-tied types (GAP: series-wide type money has no per-night figure) |
| Scan tickets button | `P3_PATHS.eventDoor` (paths.ts:67) | built |
| See who is in (tonight, owner) | `ticket_door_list_v3` via `fetchDoorList` | built; shows only when the read answers ok |
| Sales report + download | `buildReport`, `guestListCsv`, `csvFileName` (salesReportModel.ts) | built; no emails |
| N of N checked in | door list in/total | built (tonight only) |
| Buyer search, 50 at a time, empty text | `ticket_orders_for_organiser_v1` via `fetchOrders` (returns all rows, no 100 cap) | built |
| Refund | existing `RefundSheet` | reused |
| Manager rows "Order XXXXXXXX / N tickets" | `ticket_order_statuses_for_organiser_v1`, `shortRef` | built |
| Loading / error + Try again | react-query state | built; search text is component state so an error never clears it |
| GAP: weekly buyer list | orders carry no night id, so buyers list covers night-tied types only | left out |
| GAP: one row per order, not per buyer | | by choice |

Coverage: 11 built, 2 gaps.
