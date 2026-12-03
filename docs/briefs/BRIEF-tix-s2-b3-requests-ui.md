# BRIEF: ticketing slice 2, B3 orders view UI (Requests block, Load more, empty state, manager counts), flag ticketOrdersV2

Brief-version: 2
Branch: claude/tix-s2-b3-requests-ui
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Wording of the refund sheet and the admin banner are B4, not here.
Size: 5 files, 400 lines max
Design: mockup https://claude.ai/artifact/Q69RVWuvH4377Gk8Vz94gV screens 1, 5 and 7 (manager part). Owner said "build this" 2026-12-03 (choices 1A 2A 3A 4A).
Read first: docs/briefs/INVENTORY-tix-s2-orders.md (from B2, already on main), src/modules/organiser/p3/tickets/TicketsEntry.tsx (the orders view: ordersCard ~line 349, the per-order rows ~300-345, Refund button ~331, RefundSheet use ~570; file is 33 KB, grep then read slices), src/modules/organiser/p3/tickets/requestsApi.ts and data.ts (useRefundRequests, from B2), src/modules/organiser/p3/tickets/model.ts (shownOrders ~line 98), src/modules/organiser/tickets/ticketStatus.ts (the ONE status-word map: reuse, never add a second), the existing look file for the tickets screens (look.css next to TicketsEntry).

## Goal
With flag ticketOrdersV2 ON the orders view shows a "Requests (n)" block above "All orders" with Refund and Decline per request, a Load more button instead of silently cutting the list, and a helpful empty state. A manager seat sees counts only. With the flag OFF the orders view is exactly as today (byte-identical output in a flag-off test).

## What main lacks
- any screen that reads refund requests -- grep: useRefundRequests in TicketsEntry.tsx (none today)
- RequestsBlock component -- grep: RequestsBlock

## Files
- src/modules/organiser/p3/tickets/RequestsBlock.tsx (new)
- src/modules/organiser/p3/tickets/TicketsEntry.tsx (edit via scripts/safe-edit.py: mount the block, Load more, empty state; keep edits small)
- src/modules/organiser/p3/tickets/look.css (or the look file TicketsEntry already imports; edit via scripts/safe-edit.py)
- src/modules/organiser/p3/tickets/model.ts (only if Load more paging needs a helper; else untouched)
- src/modules/organiser/p3/tickets/__tests__/requestsBlock.test.tsx (new)

## What to build
0. INVENTORY.md first: extend docs/briefs/INVENTORY-tix-s2-orders.md (it already lists the orders view items) by marking each item covered by B3 / B4 / unchanged with file:line, then build. Report coverage (covered / total) at the end. (INVENTORY.md edits count toward the file list; keep it to a few lines.)
1. Gate everything below on `flags.ticketOrdersV2` read INSIDE TicketsEntry and passed as `enabled` to `useRefundRequests(occurrenceIds, enabled)` (review nit N1 from B2: the flag must really be passed). Occurrence ids = the series' next dates, max 3, as B2 expects. Money and Refund are the owner's (and admin): `canRefund(org.role)`. A manager sees no Requests block and no amounts.
2. RequestsBlock: section label "Requests (n)" (mockup `.sec`), a card with the orange border `.req`. Per request two rows: info row (buyer first name, "N ticket(s) &middot; &pound;X.XX", "asked 2 days ago" / "asked today"; right side pill "Waiting") then an action row with `Refund` (primary) and `Decline` (secondary). Block is hidden when there are 0 requests. Refund = find the order by request.order_id in the loaded orders and call the SAME `setRefunding(order)` the order row uses (opens the existing RefundSheet; no new sheet). If the order is not in the loaded list, show the Refund button disabled with the reason "Open the order below first" (never a button that cannot work).
3. Decline: one tap opens a small confirm line in place ("Decline this request? The buyer is not refunded." with `Decline` and `Keep it`), then `declineRefundRequest`. While sending the buttons lock (never a second request). On `{ok:true}` or `not_open` invalidate the requests query and the request leaves the list; on `not_allowed` show "You cannot decline this request."; on `network` show "No answer. Try again." and keep the row. Unknown failure copy must say no more than "can't do this" (review nit N4).
4. Error state (review nit N2): if the requests read fails, show one line "Requests did not load. Try again." with a Retry button; the orders list below still works.
5. Load more: the orders list shows 50, then a `Load more (50 more)` secondary button that reveals the next 50 client side (the reader already returns all orders in one reply; paging is client side from `shownOrders`). Hide the button when nothing is left. Count line above stays truthful ("19 paid" is the real count, not the page).
6. Empty state (no orders at all): card with "No orders yet" and "Share the event so people can buy." and a `Share this event` button that uses the same share action the page already has (grep share in the tickets module; if none exists, show the text without a button, never a dead button). Requests block hidden.
7. Status words: use the existing shared map only (Paid, Waiting, Refunded, Part refunded, Disputed, Expired). Part-refunded rows keep the note from `partRefundedNote`.
8. Look: paste these exact values into the CSS (from the mockup, tickets look): `.card{border:1px solid #e4dbd2;border-radius:20px}` `.rw{min-height:56px;padding:10px 16px;gap:12px}` rows separated by `border-top:1px solid #e4dbd2`; name `.t` 600 16px #1d0a03; sub-lines `.s` 16px #5f5248; amount 24px 700 line-height 1.2; pill 13px 600 padding 4px 10px radius 999 (Waiting bg #fde8dc fg #8a3510; Paid bg #e2f4ea fg #17663f; Refunded/grey bg #f0f0f0 fg #464646); request card border-color #f0703a; section label 13px 700 uppercase letter-spacing .06em #5f5248 margin 0 0 6px; primary button min-height 52px radius 15px 17px 600 bg #f0703a fg #1d0a03 border 1px solid #f0703a; secondary same size with bg #fff border #e4dbd2; small buttons min-height 44px 16px padding 0 16px; gap between the two small buttons 8px. Use explicit px sizes (the site shrinks rem on phones). Reuse existing class names where a matching one exists (no look change to other screens).
9. Flag OFF: no hook call (the B2 hook already makes none), no markup change. Test it with a snapshot of the orders view flag off.
10. Tests (new, table-driven): 0 requests (block hidden); 2 requests render both with Refund/Decline; Refund opens the sheet for the matching order; Refund disabled with reason when order not loaded; Decline success removes the row; Decline `not_open` removes it; Decline `network` keeps it and shows the message; manager seat sees no block and no amounts; 120 orders show 50 then Load more reveals 100 then 120 and the button disappears; empty state text; requests read error shows Retry; flag off = snapshot equal to before.
11. Use HTML entities (`&mdash;` `&pound;` `&middot;`) in JSX for punctuation.

## Do NOT touch
RefundSheet.tsx (B4), ticketStatus.ts, requestsApi.ts and data.ts (done in B2; if a bug needs a change there, stop and say so in the PR), any workflow (.github/**), .env*, supabase/**, admin repo, any file not under Files.

## Done when
One push; unit tests green and the lint chain run; PR body has the "Verified on real data" block (prod facts: 19 paid, 1 part refunded, 2 refunded, 12 expired, 0 refund requests ever; say under "Not verified" that no request has been seen on prod and the screen was not walked on a phone) and the per-job CI table; last commit subject ends with the [worker-done ...] marker. Do not merge.
