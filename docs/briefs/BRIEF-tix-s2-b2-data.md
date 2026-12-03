# BRIEF: ticketing slice 2, B2 data layer (refund requests read + decline, flag ticketOrdersV2)

Brief-version: 2
Branch: claude/tix-s2-b2-data
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. No UI in this brief.
Size: 5 files, 350 lines max
Design: none (no screen changes; B3 builds the screen). 
Read first: src/modules/organiser/tickets/ticketsApi.ts (fetchOrders, writeResult, db(), how RPCs are called and mapped), src/modules/organiser/p3/tickets/data.ts (useSeriesOrders, ~line 99), src/lib/featureFlags.ts (ticketEditorV3 line ~177 = the pattern), src/modules/organiser/tickets/ticketStatus.ts (the ONE order status-word map already exists: do NOT add a second one).

## Goal
The tickets orders view can read the open refund requests of a night and decline one. Only the data functions, hooks and the flag. Nothing renders them yet.

## What main lacks
- flag ticketOrdersV2 -- grep: ticketOrdersV2
- a caller of organiser_refund_requests_v1 / decline_ticket_refund_request_v1 (none in src today) -- grep: organiser_refund_requests_v1

## Files
- src/lib/featureFlags.ts (edit via scripts/safe-edit.py)
- src/modules/organiser/p3/tickets/requestsApi.ts (new)
- src/modules/organiser/p3/tickets/data.ts (edit via scripts/safe-edit.py: add one hook)
- src/modules/organiser/p3/tickets/__tests__/refundRequests.test.ts (new)
- docs/briefs/INVENTORY-tix-s2-orders.md (new)

## What to build
0. Write INVENTORY.md first (docs/briefs/INVENTORY-tix-s2-orders.md): every field, state and option of the current orders view and the refund request rows (file:line), marked covered here / B3 / B4. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. Flag `ticketOrdersV2` = import.meta.env.VITE_ENABLE_TICKET_ORDERS_V2 === 'true', default off, comment in the style of ticketEditorV3 (OFF = orders view exactly as today).
2. requestsApi.ts (same db().rpc helper and error style as ticketsApi.ts):
   - `fetchRefundRequests(occurrenceId)` calls RPC `organiser_refund_requests_v1` with `{ p_occurrence_id }`. Reply `{ ok, requests: [{ request_id, order_id, buyer_name, ticket_label, quantity, amount_pence, currency, night_date, asked_at }] }`. `ok:false` with reason `not_allowed` returns an empty list (a manager sees none), no throw. Any other error throws.
   - `declineRefundRequest(requestId)` calls RPC `decline_ticket_refund_request_v1` with `{ p_request_id }`. Reply `{ ok:true, status:'declined' }` or `{ ok:false, reason: 'not_allowed' | 'not_open' }`. Return `{ ok:true } | { ok:false, reason }`; a network error returns `{ ok:false, reason:'network' }` (never throws, so a screen keeps what the person typed).
   - Parse defensively: missing/NaN numbers become 0, null buyer_name becomes 'A dancer', unknown keys ignored. Export the `RefundRequest` type.
3. data.ts: `useRefundRequests(occurrenceIds, enabled)` = react-query, key `[...ticketKeys.all, 'requests', ids.join(',')]`, fetches each id in parallel (max 3; the caller passes the series' `next_dates` occurrence ids) and returns the merged list sorted by asked_at ascending. `enabled` false = no call at all. Invalidation after a decline is the caller's job (say so in the file header).
4. Tests (new; table-driven): empty list; 3 requests across 2 nights merged and sorted; not_allowed gives none and no throw; null buyer_name; garbage amount; decline ok / not_open / not_allowed / network; flag off = hook makes no rpc call (spy). A grep-style test that neither RPC name appears outside requestsApi.ts.
5. Do not call any refund RPC here. Decline only closes a request; it never moves money.

## Do NOT touch
TicketsEntry.tsx, RefundSheet.tsx, ticketStatus.ts, any workflow (.github/**), .env*, supabase/**, any file not under Files. Use HTML entities for punctuation in anything that reaches the screen.

## Done when
One push; unit tests green and the lint chain run; PR body has the "Verified on real data" block (prod facts: 0 refund requests ever; say honestly under "Not verified" that the RPC was not called against prod) and the per-job CI table; last commit subject ends with the [worker-done ...] marker. Do not merge.
