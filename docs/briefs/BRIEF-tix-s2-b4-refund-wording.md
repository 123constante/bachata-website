# BRIEF: ticketing slice 2, B4 refund sheet wording, failure messages, admin banner, B3 nits, flag ticketOrdersV2

Brief-version: 2
Branch: claude/tix-s2-b4-refund-wording
Lane: careful, Opus (money). Repo 123constante/bachata-website. One PR.
Size: 5 files, 400 lines max
Design: mockup https://claude.ai/artifact/Q69RVWuvH4377Gk8Vz94gV screens 2, 3, 4 (refund sheet, failure, admin). Owner said "build this" 2026-12-03 (choices 1A 2A 3A 4A).
Read first: docs/briefs/INVENTORY-tix-s2-orders.md, src/modules/organiser/p3/tickets/RefundSheet.tsx (12 KB; both the r4 branch ~152 and the p3 branch ~192 render), src/modules/organiser/p3/tickets/RequestsBlock.tsx and TicketsEntry.tsx (B3, on main; file is 33 KB, grep then read slices: `ordersV2`, `<RefundSheet`, `refresh = `), src/modules/organiser/tickets/ticketModel.ts (refundQuestion ~645, refundPartQuestion ~673, refundReasonMessage ~783: shared with the flag-off path, DO NOT edit it), src/modules/organiser/p3/tickets3/TicketEditor.tsx lines ~129 and ~197 (AdminBanner and the showAdmin rule: copy that rule, do not invent another).

## Goal
With flag ticketOrdersV2 ON the refund sheet speaks plainly about what the buyer gets and what Stripe keeps, says in words why a refund failed (never losing a typed amount), shows an admin banner when an admin acts for an organiser, and says when it is answering a buyer's request. With the flag OFF the sheet is exactly as today (byte-identical flag-off test). Also three small B3 nits.

## What main lacks
- v2 refund wording -- grep: "Stripe keeps its payment fee" (none today)
- admin banner on the refund sheet -- grep: "Refunding as admin for"
- requests query refresh after a refund -- grep: `'requests'` in TicketsEntry.tsx onDone (only onGone has it)

## Files
- src/modules/organiser/p3/tickets/RefundSheet.tsx (edit via scripts/safe-edit.py: new optional props `v2`, `request`, `adminFor`; new exported word helpers live in this file, NOT in ticketModel.ts)
- src/modules/organiser/p3/tickets/TicketsEntry.tsx (edit via scripts/safe-edit.py: pass the props; nits N1 and N6)
- src/modules/organiser/p3/tickets/RequestsBlock.tsx (nit N2 only)
- src/modules/organiser/p3/tickets/__tests__/refundWording.test.tsx (new)
- docs/briefs/INVENTORY-tix-s2-orders.md (few lines)

## What to build
0. INVENTORY.md first: in docs/briefs/INVENTORY-tix-s2-orders.md mark each remaining item as covered by B4 / unchanged with file:line, then build. Report coverage (covered / total) at the end.
1. Props. RefundSheet gets optional `v2?: boolean` (= flags.ticketOrdersV2, read in TicketsEntry), `request?: { askedAt: string } | null` (the open request for this order from the requests query data, matched by order_id, else null) and `adminFor?: string | null` (organiser name when showing the admin banner). `v2` falsy = every code path as today, no other prop is read.
2. Body wording (v2 only), replacing `q.body` / `part.body` text in BOTH render branches (r4 and p3). All: "The buyer gets back &pound;X.XX, the ticket price. Stripe keeps its payment fee. The N tickets stop working at the door." (1 ticket: "The ticket stops working at the door."). Part refund: "The buyer gets back &pound;X.XX, the ticket price. Stripe keeps its payment fee. Their tickets stay valid." Whole remainder typed as a part keeps the existing sentence "This gives back everything that is left on the order. Cannot be undone." appended is NOT wanted: use "The buyer gets back &pound;X.XX. Stripe keeps its payment fee." only. X = the amount the sheet already computes (refundAmount / validated pence), never a new sum. If the order has a booking fee (bookingFeePence > 0) keep the existing ", booking fee included" fact: "The buyer gets back &pound;X.XX, booking fee included. Stripe keeps its payment fee."
3. Request line (v2 only, when `request` set): above the body, one line "Asked by the buyer 2 days ago. Refunding closes the request." Day word via the existing `dayWord(request.askedAt, today)` helper pattern in RequestsBlock (reuse `askedLabel`, export it if needed, no second copy). No request = no line.
4. Failure messages (v2 only; map `out.kind` / `out.reason` in `go()`; the existing key and `endsRefundPress` logic stays exactly as is):
   - reason `stripe_error`: "Stripe said no. Nothing was refunded. Try again, or check the payment in Stripe."
   - kind `failed` with reason `network` (or unknown kind, no answer): "No answer. The refund may not have gone through. Tap Refund again to check."
   - every other reason keeps `refundReasonMessage`.
   - While sending the confirm button reads "Sending&hellip;" (was "Refunding&hellip;") and is disabled with aria-busy (one tap, never two requests).
   - The typed amount and the chosen mode (all / part) stay exactly as typed after ANY failure (the sheet stays open; assert this in a test, including a retry after `network` reusing the held key).
5. Admin banner (v2 only): when `adminFor !== undefined` and not null render a note at the top of the sheet body: "Refunding as admin for {name}" (name fallback "this organiser"), `role="note"`, `data-testid="tix-refund-admin-banner"`, same look as the editor banner class (reuse the existing class if it is reachable from this sheet; else a 6-line class in the sheet's existing css). Never shown to an organiser owner. In TicketsEntry compute `adminFor` with the SAME rule as TicketEditor.tsx:197 (`useIsAdmin()` isAdmin && no org role && not pending) and the organiser name the screen already has.
6. B3 nit N1: TicketsEntry.tsx RefundSheet `onDone` must also invalidate `[...ticketKeys.all, 'requests']` (so a refunded request leaves the Requests block). Gate on `ordersV2` so flag off adds no call.
7. B3 nit N2: RequestsBlock.tsx ~136 renders "All orders" under the block; in the list view the orders card also has its own heading, so the page shows two headings. Render the "All orders" label only when the orders card does not already show a heading (read the current markup; keep one heading, never zero).
8. B3 nit N6: TicketsEntry.tsx: the requests read is already enabled by `ordersV2 && canRefund(org.role)`; ALSO require `showMoney` (owner AND moneyVisible) so a seat without money visible makes no call. Test: moneyVisible false = hook enabled false.
9. Not in this brief (note under "Not verified" in the PR): B3 nit N4 (empty card narrower than the B3 brief).
10. Look: reuse existing classes only; the new lines are `.p3-note` / `.r4-hint` style text, no new colours except the admin banner (same as editor). Explicit px sizes. Use HTML entities (`&pound;` `&hellip;`) in JSX.
11. Tests (new, table-driven, file refundWording.test.tsx): v2 off = snapshot equal to today for whole, part, r4 and p3 branches; v2 on whole refund 1 ticket and 3 tickets wording; part wording; part = whole remainder wording; booking fee wording; request line "today" and "2 days ago", absent without request; `stripe_error` message; `network` message and the held key reused on retry; typed amount kept after each failure; confirm reads "Sending&hellip;" and a second tap sends nothing; admin banner shown for admin (with name and fallback), absent for owner; onDone invalidates requests only when v2; N6 hook disabled when moneyVisible false.

## Do NOT touch
ticketModel.ts, ticketStatus.ts, requestsApi.ts, data.ts, ticketsApi.ts (refund command and its keys stay), any workflow (.github/**), .env*, supabase/**, admin repo, any file not under Files. If a bug needs one of these, stop and say so in the PR.

## Done when
One push; unit tests green and the lint chain run; PR body has the "Verified on real data" block (prod facts: 19 paid, 1 part refunded, 2 refunded, 12 expired, 0 refund requests ever; "Not verified": no request seen on prod, no real Stripe refund pressed, screen not walked on a phone) and the per-job CI table; last commit subject ends with the [worker-done ...] marker. Do not merge.
