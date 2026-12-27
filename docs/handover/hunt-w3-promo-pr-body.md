## Summary
fix(tickets): a discount code is judged on the whole basket, as checkout does (B35).

The ticket picker checked a code on each line alone and refused it if any one line failed. A cheap line that fell under 30p with the code on refused the whole basket, although checkout would take it.

- The picker now makes one call, `ticket_promo_basket_preview_v1`, for the basket. The old total, the saving and the new total come from that reply; the booking fee is added as before.
- Refusal wording, the 400ms pause and the dropping of stale replies are unchanged. The reply's `line` is read but not shown: the picker never named a line.
- Free tickets are still left out of the call, as before. They add nothing to the sums.
- The classic single-ticket screen keeps `ticket_promo_preview_v2`, untouched.
- No migration. Undo: revert this PR.

Tests changed, and why: the picker tests mocked the old per-line function, which the picker no longer calls. They now fake the database reply and assert the exact call. The "net never below 0" case went with the local subtraction it tested; the server now does that sum.

## Verified on real data
- Shapes surveyed: read-only, counts only, prod. 18 ticket types on sale: 15 on events with several types, 3 on events with one; all paid, all series-wide, none under £1. 2 active percent codes, 1 of them on an event with several types.
- Checks run: the live function on a real 6-line basket (2 of each) accepted the code, and its discount equalled the sum of the old per-line answers. Real refusals seen: unknown_code, outside_sales_window, night_required, not_found. Tickets tests and batchCalls: 1206 passed. On the unfixed picker the mixed-basket and whole-basket-refusal tests were red; the stale-reply and no-signal tests were already green there (behaviour kept). Full unit run on 63f602c plus the inline edit made while it ran: 18 failed, 44571 passed. 17 of the 18 fail the same way on main fe8d9fe in this sandbox; the other (teamR2Screens, B89) passed when run again. tsc run on 0729142: 0 errors in branch files. Knip, dancer-area isolation, mojibake, integrity, legacy-tables and legacy-program-rpcs pass. lint:architecture and check:images (strict) exit 1 here with output identical to main. Code review, one round: no findings.
- NOT verified: a real mixed basket under 30p on one line (no such ticket type exists on prod, so that case is faked in tests and the walk). A real payment. GitHub check results per job and the Vercel preview (this session could not reach either).

## Phone QA
- Sizes checked: 390x844 and 320x640, local dev server with a faked ticket list and faked code replies.
- Walked: open tickets, add a 40p and a £15 ticket, apply a code with no signal, then an expired code, then a good code, then add a third ticket. Typed code and basket stayed after both failures; £15.40 became £7.70, then £25.40 became £12.70; one call each time; nothing spilled sideways. After the walk, one expression moved inline (same value); it was covered by tests, not walked again.
- Not verified: a real phone, and Continue to Stripe (blocked off the live site; the checkout body is covered by tests).

## Handover
- Done: everything in docs/briefs/hunt-w3-promo.md (branch brief/hunt-w3-promo). PR #3756, opened by the bot.
- Left: paste this file into the PR body, which still has its TO FILL lines. The session was told not to use gh api, and gh pr is refused there.
- Lint note: eslint counts on TicketPickerB1.tsx are the same as main (2). Moving the old-total expression into its own variable makes three older hidden warnings appear, so it stays inline.
