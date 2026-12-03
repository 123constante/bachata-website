# HANDOVER: tix-s2-b3-requests-ui (B3, flag ticketOrdersV2)

Branch: claude/tix-s2-b3-requests-ui. Build commit 5fa82a3 (+ this handover commit).
**PR: NOT opened** -- the task forbids `gh api` and `gh` is not installed here, so this worker can only push. Owner / orchestrator: open a PR from this branch with the body below.

## Done
- `RequestsBlock.tsx` (new): "Requests (n)" label, orange-bordered card, per request name / "N ticket(s) &middot; &pound;X &middot; asked ..." / Waiting pill (ORDER_STATUS_WORD, the one map), Refund (opens the existing RefundSheet via `setRefunding`) and Decline (in-place confirm, locked while sending, ok/not_open remove the row + invalidate, not_allowed / network keep it with copy). Refund disabled with "Open the order below first" when the order is not loaded (and "Nothing left to refund on this order." when it is fully refunded or in flight). Read error = one line + Retry. Hidden at 0 requests and when there are no orders.
- `TicketsEntry.tsx`: `flags.ticketOrdersV2` read inside, passed as `enabled` (with `canRefund(org.role)`) to `useRefundRequests(next_dates ids)`; block mounted above the orders card (list page and orders sheet; owner with money only); orders sheet pages 50 + "Load more (N more)"; v2 empty card "No orders yet / Share the event so people can buy." (no button: the tickets module has no share action).
- `look.css`: `.tix-look-rq-*` rules with the brief's exact px values (prefix keeps the existing "every selector under .tix-look" tests green; no other screen changes).
- Tests: `__tests__/requestsBlock.test.tsx`, 17 cases; flag off is pinned to sha256 of the orders sheet as rendered on main d84ddac (both with orders and empty).
- INVENTORY updated: 18 of 18 B3 items accounted for.

## Deviations (owner to confirm)
1. The v2 empty card shows only when a ticket type is On sale; with nothing on sale the old `noOrdersText` stays (telling people to share an event they cannot buy for would be wrong).
2. The block also shows on the list page above "Orders", not only in the orders sheet: with 2 or fewer orders there is no "See all", so a request would otherwise be unreachable.
3. Load more says the true remainder ("Load more (20 more)" on the last page), not always "50 more".

## Vercel preview
Not read: the Vercel API call from this sandbox returned no JSON (proxy). The push of 5fa82a3 builds a preview; take its URL from the PR checks.

## Left / next
- B4: refund-sheet wording; closing a request after a refund from it (today the request stays listed until the server closes it).
- Lint chain: 4 links red on main already (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing), none naming a file on this branch.

## PR body
```
## Summary
Ticketing slice 2, B3 (flag `ticketOrdersV2`, default off): Requests block above All orders (Refund / Decline), Load more on the orders view, helpful empty state. Manager seat: no requests read, no block, counts only. Flag off: orders view hash-equal to main.

## Verified on real data
- Shapes surveyed: prod facts from the brief (19 paid, 1 part refunded, 2 refunded, 12 expired, 0 refund requests ever); tests cover 0 / 2 requests, request whose order is not loaded, 120 orders, 0 orders, manager and contributor seats, all four decline answers, requests read error.
- Checks run: vitest p3/tickets (42 files, 1295 tests green); tsc --noEmit 0 errors in branch files; check:mojibake clean; lint chain run (4 links red, all pre-existing on main, none in branch files); 390x844 render of the orders sheet with real CSS (no horizontal scroll, 44px buttons).
- NOT verified: no refund request has ever been seen on prod; the screen was not walked on a phone or on a live deploy with the flag on; PR CI not read from here (gh unavailable).

## Phone QA
- Sizes checked: 390x844 (jsdom render of the orders sheet + p3.css / r4.css / look.css in Chromium)
- Walked: Requests block with 2 requests (one confirm open, one Refund disabled with reason), All orders list, Load more button.
- Not verified: a real phone; the live app with the flag on (Vercel preview needs VITE_ENABLE_TICKET_ORDERS_V2=true and an owner login).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBPKyrzCs92cGH5pMy
```
tsc run on 5fa82a3: 0 errors in branch files.
