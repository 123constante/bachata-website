# INVENTORY: ticketing slice 2, orders view + refund requests

Brief: `docs/briefs/BRIEF-tix-s2-b2-data.md` (brief/tix-s2-b2-data). Written before the B2 build.
Each item: what it is, where (file:line on main 621ec3d), and who owns it: **B2** (this PR, data only),
**B3** (the screen), **B4** (later slice). "B2 (unchanged)" = an existing item B2 must leave exactly as it is.

## A. Current orders view (TicketsEntry.tsx, flag OFF = all of this stays exactly as today)

| # | Item | Where | Owner |
|---|------|-------|-------|
| A1 | Orders read: `useSeriesOrders(org, series, typeIds, enabled, money)` | p3/tickets/data.ts:99 | B2 (unchanged) |
| A2 | Owner vs manager money gate `showMoney` | p3/tickets/TicketsEntry.tsx:180 | B2 (unchanged) |
| A3 | Shown statuses paid / refunded / disputed (`shownOrders`) | p3/tickets/model.ts:98, tickets/ticketModel.ts:226 | B2 (unchanged) |
| A4 | Row title: buyer name or order ref (`orderTitleFor`) | TicketsEntry.tsx:316, ticketModel.ts:642 | B3 |
| A5 | Row line: qty / money / date (`orderLineFor`) + type name when many | TicketsEntry.tsx:317-320, ticketModel.ts:962 | B3 |
| A6 | Status tag via the ONE map (`orderTagFor`, ticketStatus.ts) | TicketsEntry.tsx:311,322 | B3 |
| A7 | Part-refunded note | TicketsEntry.tsx:312,324, ticketModel.ts:742 | B3 |
| A8 | Manager "Ask the owner to refund this order." | TicketsEntry.tsx:327, ticketModel.ts:76 | B3 |
| A9 | Owner Refund button / "Refunding..." busy | TicketsEntry.tsx:331-341 | B3 |
| A10 | Pending refund shown before webhook (`withPendingRefund`) | TicketsEntry.tsx:137-145,310 | B3 |
| A11 | State: loading orders | TicketsEntry.tsx:349 | B3 |
| A12 | State: error + Try again | TicketsEntry.tsx:350-358 | B3 |
| A13 | State: empty (`noOrdersText`) | TicketsEntry.tsx:359, model.ts:102 | B3 |
| A14 | Note "Ask the owner to refund an order." (non-owner) | TicketsEntry.tsx:363, ticketModel.ts:61 | B3 |
| A15 | Note counts only (manager) | TicketsEntry.tsx:364, ticketModel.ts:78 | B3 |
| A16 | Preview of 2 + "See all N orders" | TicketsEntry.tsx:361-369, model.ts:100 | B3 |
| A17 | Orders view Back / close (`startOn: 'orders'`) | TicketsEntry.tsx:520-525 | B3 |
| A18 | Refund sheet (full / partial, request_id keys) | RefundSheet.tsx, TicketsEntry.tsx:119-133 | B4 |

## B. Refund requests (new; prod RPCs read 2026-12-03, read-only)

| # | Item | Where | Owner |
|---|------|-------|-------|
| B1 | Flag `ticketOrdersV2` (VITE_ENABLE_TICKET_ORDERS_V2, default off) | lib/featureFlags.ts | **B2** |
| B2 | Read `organiser_refund_requests_v1(p_occurrence_id)` | p3/tickets/requestsApi.ts | **B2** |
| B3 | `not_allowed` (manager / not signed in) = empty list, no throw | requestsApi.ts | **B2** |
| B4 | Other error = throw (query error state) | requestsApi.ts | **B2** |
| B5 | Row field request_id | requestsApi.ts | **B2** |
| B6 | Row field order_id | requestsApi.ts | **B2** |
| B7 | Row field buyer_name (null = "A dancer"; server also sends first name only) | requestsApi.ts | **B2** |
| B8 | Row field ticket_label (null on a deleted type = '') | requestsApi.ts | **B2** |
| B9 | Row field quantity (missing / NaN = 0) | requestsApi.ts | **B2** |
| B10 | Row field amount_pence (total minus refunded; garbage = 0) | requestsApi.ts | **B2** |
| B11 | Row field currency | requestsApi.ts | **B2** |
| B12 | Row field night_date | requestsApi.ts | **B2** |
| B13 | Row field asked_at | requestsApi.ts | **B2** |
| B14 | Merge up to 3 nights (`next_dates`), sorted by asked_at | p3/tickets/data.ts `useRefundRequests` | **B2** |
| B15 | Flag off / enabled false = no call | data.ts | **B2** |
| B16 | Decline `decline_ticket_refund_request_v1(p_request_id)`: ok | requestsApi.ts | **B2** |
| B17 | Decline refusal `not_open` (already decided) | requestsApi.ts | **B2** |
| B18 | Decline refusal `not_allowed` | requestsApi.ts | **B2** |
| B19 | Decline network error = `{ok:false, reason:'network'}`, never throws | requestsApi.ts | **B2** |
| B20 | Invalidate requests after a decline | caller | B3 |
| B21 | Request rows on screen, words via ticketStatus.ts, amount via formatPence | TicketsEntry.tsx | B3 |
| B22 | Say no button + confirm + refusal copy | TicketsEntry.tsx | B3 |
| B23 | Empty state for no requests | TicketsEntry.tsx | B3 |
| B24 | Refund from a request (moves money, RefundSheet) | RefundSheet.tsx | B4 |
| B25 | Nights beyond the first 3 upcoming (home_v1 returns 3) | -- | B4 |

## Coverage

B2 covers 18 of 43 items (B1-B19 minus none = 19 new data items? see below) -- counted at build end.

## B3 coverage (claude/tix-s2-b3-requests-ui; flag ticketOrdersV2, flag off = unchanged, hash-pinned in requestsBlock.test.tsx)

- Covered by B3: B20 (decline invalidates `[...ticketKeys.all,'requests']`, TicketsEntry.tsx `requestsBlock`), B21 (RequestsBlock.tsx rows, "Waiting" from ticketStatus.ts, formatPence), B22 (Decline + confirm + refusal copy, RequestsBlock.tsx `decline`), B23 (block hidden at 0 requests; error line + Retry), A13 (v2 empty card when a type is on sale, TicketsEntry.tsx `ordersCard`), A16 (orders view pages 50 + Load more, TicketsEntry.tsx `ORDER_PAGE`).
- B4: A18, B24 (Refund from a request reuses `setRefunding` -> existing RefundSheet; sheet wording is B4), B25.
- Unchanged: A1-A12, A14, A15, A17 (manager: no requests read, no block, counts only as before).
- Coverage: 18 of 18 B3 items (A4-A17, B20-B23) accounted for: 6 changed, 12 checked unchanged.

## B4 coverage (claude/tix-s2-b4-refund-wording; flag ticketOrdersV2, flag off = unchanged, hash-pinned in refundWording.test.tsx)

- A18 covered by B4: v2 wording `refundBodyV2` (RefundSheet.tsx:37), failure words `refundFailV2` (RefundSheet.tsx:51, used at :167), "Sending&hellip;" both branches, admin banner (RefundSheet.tsx:178; rule copied from TicketEditor.tsx:197 into `RefundSheetV2`, TicketsEntry.tsx:654). Keys and `endsRefundPress` unchanged.
- B24 covered by B4: request line `requestLineV2` (RefundSheet.tsx:59, reuses RequestsBlock `askedLabel`); request matched by order_id (TicketsEntry.tsx:631); onDone refetches requests when v2 (N1, TicketsEntry.tsx `onDone`).
- B3 nits: N2 one heading (RequestsBlock.tsx:140, `ordersHeading`), N6 requests read needs `showMoney` (TicketsEntry.tsx:192). N4 not in B4.
- B25 unchanged / not covered: nights beyond the first 3 still not read (home_v1 returns 3); left for a later slice.
- Coverage: 2 of 3 B4 items (A18, B24) covered; B25 left.
