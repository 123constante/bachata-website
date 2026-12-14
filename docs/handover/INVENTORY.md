# INVENTORY: the cancelled date on the event page (refunds-on-night fix, dt_7dd39e06a93e)

Scope: what an owner sees today on a CANCELLED date in the organiser event page (`organiserMatchEventPage` on),
weekly and one-off, with and without `organiserRefundOnNight`. Website paths are under `src/modules/organiser/p3/`.

| # | Field / state / option | Weekly | One-off | Website file:line | Fix batch |
|---|---|---|---|---|---|
| 1 | "This date is cancelled." line | yes | yes | `v2/CancelNight.tsx:253` | kept |
| 2 | Cancel reason | yes | yes | `v2/CancelNight.tsx:254` (`CancelledReason`) | kept |
| 3 | Put back button (+ error line) | yes | yes | `v2/CancelNight.tsx:255-256` | kept |
| 4 | Remove extra date link | extra dates only | no | `v2/CancelNight.tsx:257` | kept |
| 5 | Ended series: line only, no buttons | yes | yes | `v2/NightCancelled.tsx:19`, `v2/CancelNight.tsx:261` | kept |
| 6 | Event cancelled: event line only | yes | yes | `v2/CancelNight.tsx:239` | kept |
| 7 | Sold tiles / hub (`children` = `hubEl`) | when sold > 0 | when sold > 0 | `v2/EditorV2.tsx:258`, `v2/NightBody.tsx` cancelled branch | changed (item 2: kept under the block when free guests exist) |
| 8 | One-off rows (name, date, music, organisers, end card) = `OneOffRows` in `children` | no | when sold > 0 | `v2/EditorV2.tsx:258`, `v2/OneOffBody.tsx:118` | changed (item 1: never replaced by the block) |
| 9 | Refund block: line ("N orders to refund, £X" / "Nothing left to refund." / "No paid tickets to refund.") | flag on | flag on | `r4/R4NightRefund.tsx` night look, `r4/r4RefundModel.ts` `refundBlockOf` | kept |
| 10 | Refund all £X (red) | flag on, money left | flag on, money left | `r4/R4NightRefund.tsx` night look | changed (item 4: hidden while re-reading after a good Refund all) |
| 11 | Order rows: name, tickets, amount, mixed note, Refund / Refunded | flag on | flag on | `r4/R4NightRefund.tsx` night look | changed (item 3: refunded row prints tickets only) |
| 12 | Foot "All N orders show here." | flag on | flag on | `r4/R4NightRefund.tsx` `NIGHT_LOOK_COPY.foot` | changed (item 2: "paid orders" when free sales exist) |
| 13 | Confirm sheet (Refund / Keep, mixed-night line, sheet error) | flag on | flag on | `r4/R4NightRefund.tsx` `sheetEl` | kept |
| 14 | Loading / not allowed (manager) / no paid order: no block, tiles as before | flag on | flag on | `r4/R4NightRefund.tsx` fallback | kept (one-off: rows drawn by NightBody, not fallback) |
| 15 | Load error + Try again, tiles under it | flag on | flag on | `r4/R4NightRefund.tsx` error branch | kept |
| 16 | Green / red result note | flag on | flag on | `r4/R4NightRefund.tsx` `said` | kept |
| 17 | `after` (EventStatus, one-off live) | n/a | NOT drawn on a cancelled date (branch returns before it) | `v2/NightBody.tsx` cancelled branch | kept, as on main |

Public page: a cancelled date on `/event/:id` shows the event's cancelled state only (no organiser fields, no
refunds); unchanged by this PR (`src/modules/event-page/BentoPage.tsx`, not touched).

## GAPs
- GAP: admin app (`bachata-admin-11april`) file:line not inventoried: that repo is outside this session's scope.
  The admin refund screen is the source of the R4 copy; this PR changes no shared copy.
- GAP: free (total 0) orders are never listed by `organiser_night_refund_summary_v1`; the only way to reach free
  guests on a cancelled weekly date is the Sold tiles, hence item 2.
- GAP: on a one-off with 0 sold, `OneOffRows` is not drawn on a cancelled date (as on main).

Coverage: 17 rows; kept 12, changed 5 (rows 7, 8, 10, 11, 12), missing 0.

## refunds-on-night fix 2: when the Sold tiles stay under the block (weekly cancelled date)

Flag on (`organiserRefundOnNight` + `organiserTicketing` + `organiserCancelRefund`), weekly, cancelled date.
`children` = the Sold tiles/hub (`v2/EditorV2.tsx:255`); NightBody passes them as `fallback` only when sold > 0
(`v2/NightBody.tsx:295`).

| # | State | Tiles | Where (file:line) | Status |
|---|---|---|---|---|
| 1 | Loading | shown (fallback) | `r4/R4NightRefund.tsx:50` | kept |
| 2 | Load error + Try again | shown under the error line | `r4/R4NightRefund.tsx:47` | kept |
| 3 | Not allowed (manager) / no listed order (`refundBlockOf` null) | shown (fallback) | `r4/R4NightRefund.tsx:52` | kept |
| 4 | Block drawn, server `free_orders_to_end` = 0 | hidden, foot "All N orders show here." | `r4/R4NightRefund.tsx:112,138,141` | kept |
| 5 | Block drawn, `free_orders_to_end` > 0 | shown under the block, foot "All N paid orders show here." | `r4/R4NightRefund.tsx:112,138,141` | changed (was: sold > listed tickets, which hid free guests once a listed order was refunded) |
| 6 | Sold = 0 | none to show (`fallback` null) | `v2/NightBody.tsx:295` | kept |
| 7 | Flag off | shown when sold > 0 | `v2/NightBody.tsx:296` | kept |

## GAPs (fix 2)
- GAP: `soldCount` (from `ticketsSold`, `v2/EditorV2.tsx:142`) is the brief's "paid orders only" count; if a date has
  free guests but no paid ticket left in it, `fallback` is null (row 6) and the free guests are not reachable from
  the cancelled date. Not changed: outside the brief's 3 files / no change to `EditorV2.tsx`.
- GAP: the drawn state (weekly, every sale paid) is row 4; not re-walked in a browser on prod data this round.

Coverage (fix 2): 7 rows; kept 6, changed 1 (row 5), missing 0.
