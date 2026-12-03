# HANDOVER: tix-s2-b2-data (ticketing slice 2, B2 data layer)

Branch: `claude/tix-s2-b2-data` (from main 621ec3d). Ticket dt_3e6171e54a7d.

## Done
- All 4 build items of the brief + inventory (coverage 19 / 43, see INVENTORY-tix-s2-orders.md).
- tsc run on the branch head: 0 errors in branch files.

## Left / next steps
- **PR not opened by the worker**: the run forbids `gh api` and `gh pr` is refused in this sandbox. Open it from
  `claude/tix-s2-b2-data` with the body below (both PR body checks exit 0 on it). Do not add `automerge-ok`: the PR
  carries source code, so it is not docs/tests-only.
- Vercel preview URL: the API was unreachable from the worker. Add the preview link from the Vercel bot comment to
  the PR body. No UI changed, so there is nothing to walk.
- CI per job: not read from the worker (no gh). Expect the same reds as main (see Checks run).
- B3: render the requests (flag `ticketOrdersV2`), pass the series' `next_dates` ids, invalidate
  `[...ticketKeys.all, 'requests']` after a decline, and use the ticketStatus.ts words.

## PR body
## Summary
Ticketing slice 2, B2 data layer (brief `docs/briefs/BRIEF-tix-s2-b2-data.md` on `brief/tix-s2-b2-data`). Data only; nothing renders yet (B3 builds the screen).
- Flag `ticketOrdersV2` (`VITE_ENABLE_TICKET_ORDERS_V2`, default off). OFF = orders view exactly as today, no refund request read.
- `src/modules/organiser/p3/tickets/requestsApi.ts`: `fetchRefundRequests(occurrenceId)` (`organiser_refund_requests_v1`; `not_allowed` = empty list, other errors throw) and `declineRefundRequest(requestId)` (`decline_ticket_refund_request_v1`; returns `{ok:true}` or `{ok:false, reason: not_allowed | not_open | network}`, never throws). Defensive parse; `RefundRequest` type exported. No refund RPC is called; decline never moves money.
- `data.ts`: `useRefundRequests(occurrenceIds, enabled)`: up to 3 nights in parallel, merged, sorted by asked_at; `enabled` false = no call. The caller invalidates after a decline.
- Inventory: `docs/briefs/INVENTORY-tix-s2-orders.md`, coverage **19 / 43** built here (3 unchanged, 18 for B3, 3 for B4).

## Verified on real data
- Shapes surveyed: prod (read-only SELECT): `ticket_refund_requests` has 0 rows ever (no status of any kind). Both RPC definitions read from `pg_proc`: signatures `organiser_refund_requests_v1(p_occurrence_id uuid)` and `decline_ticket_refund_request_v1(p_request_id uuid)`, both return jsonb. Reply keys match the parser (request_id, order_id, buyer_name first name or 'A dancer', ticket_label from a LEFT JOIN so it can be null, quantity, amount_pence = total minus refunded, currency, night_date, asked_at); decline refusals are exactly not_allowed / not_open.
- Checks run: `refundRequests.test.ts` 23/23 (table-driven: empty, 3 across 2 nights sorted, max 3 nights, not_allowed, other refusal throws, null/blank buyer, garbage/NaN amount, missing quantity, null label, unknown key, decline ok / not_open / not_allowed / network error / network throw, flag off and enabled false make no rpc call, RPC names only in requestsApi.ts). `npx tsc --noEmit -p .`: 0 errors in branch files. `npm run check:mojibake` clean. `npm run lint`: 32/36 links green. The 4 red ones (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing) are red on main with the same counts and do not name a branch file. Full `test:unit`: the only failures are live-DB `*.contract.test.ts` files (no DB env here) and `tests/integrityCouldNotRun.test.ts`, which fails on main too.
- NOT verified: the RPCs were NOT called against prod (no organiser session; prod has 0 requests, so a real reply with rows has never existed). Both are known only from their definitions. No Vercel preview URL: the Vercel API was unreachable from the worker. This PR has no .tsx/.css, so there is no screen to walk. PR CI checks not read from the worker (no gh).
