# P698 + P699 website: give back your own hold on Back, send one id per checkout attempt

Brief-version: 2
Size: 8 files, 500 lines

## What main lacks
- adds: one request id per checkout attempt, kept across retries and the trip to Stripe -- grep: checkout_request_id
- adds: release the buyer's own unpaid hold when they come back from Stripe -- grep: release_own_hold

## Files
src/modules/tickets/ticketCheckoutApi.ts
src/modules/tickets/ticketCheckoutModel.ts
src/modules/tickets/orderStorage.ts
src/modules/tickets/TicketsBlock.tsx
src/modules/tickets/TicketPickerB1.tsx
tests under src/modules/tickets/__tests__/

## Aim
A buyer who taps Back on Stripe can buy again at once. A buyer whose reply was lost and taps again gets the same order,
not a second booking. The server half is live in prod (admin#3722). This is the page half only.

## The bugs (read in code, NOT proven in a browser: write a failing test for each first)
- P698: the held tickets stay held after Back from Stripe, so the last tickets read "Sold out" to that buyer.
- P699: a free booking whose reply is lost is booked again on the next tap.

## Server contract (both are POSTs to ticket-checkout, same headers as today)
Checkout: today's body plus "checkout_request_id": "<uuid>". One uuid per attempt, the same on every retry of the same
basket. Keep it with the order_id across the trip to Stripe.

| Reply | Status | What the page does |
|---|---|---|
| { ok: true, order_id, free: true } | 200 | as today; a repeat gets the same order_id |
| { ok: true, order_id, checkout_url, hold_expires_at } | 200 | as today; a repeat gets the same open session |
| { ok: false, reason: "request_mismatch" } | 409 | basket, price, code, night or email changed: make a new id |
| { ok: false, reason: "checkout_closed" } | 409 | that order is over: make a new id |
| { ok: false, reason: "checkout_completed", order_id } | 409 | paid or being confirmed: show the order, do not buy again |
| { ok: false, reason: "checkout_in_progress" } | 409 | still opening: send the same id again shortly |

All other refusals are unchanged. After stripe_error or internal_error retry with the same id; if that answers
checkout_closed, make a new one. A changed name alone is not a mismatch.

Release: { "action": "release_own_hold", "order_id": "<uuid>", "checkout_request_id": "<uuid>" }

| Reply | Status | Meaning |
|---|---|---|
| { ok: true, released: true } | 200 | closed unpaid. Make a new id to buy again |
| { ok: false, reason: "not_found" } | 404 | no order has this pair of ids |
| { ok: false, reason: "not_releasable" } | 409 | paid, being paid, free, or not at Stripe yet. Nothing changed |
| { ok: false, reason: "rate_limited" } | 429 | nothing changed |
| { ok: false, reason: "stripe_error" or "internal_error" } | 502 / 500 | an open hold ends by itself |
| { ok: false, reason: "invalid_request" } | 400 | an id is missing or not a uuid |

## What to build
- Both buy screens (TicketsBlock and TicketPickerB1) behave the same: one shared helper, never two copies.
- Release fires only on a real return from Stripe without paying (Back button, including a page restored from the
  back-forward cache, and Stripe's own cancel link). It never fires on the thanks page or for a free order. After a
  successful release the ticket list is read again so "Sold out" clears.
- Release failing is silent: nothing is shown, the basket and typed name and email stay.
- No new screen and no redesign. Any new message reuses the existing error line and plain words.
- Never lose typed input on any refusal.
- Blocked storage must not break buying.

## What can go wrong: test each
Back from Stripe with the tab restored from cache; reload after Back; release answers not_releasable because payment
landed; basket changed after a lost reply; two quick taps; checkout_completed; checkout_in_progress; storage blocked.

## Do NOT touch
Admin repo, the density-excluded calendar files, workflows, `.env*`.

## Six situations
- Signed out: both work, buying needs no sign-in
- No signal: typed input kept, the retry sends the same id, a failed release is silent
- Reload or back: the id and order id survive; release runs once and a second call changes nothing
- Second save: a second tap or second release sends the same ids and changes nothing more
- Account type: guest and signed-in buyer both covered
- Off or not loaded: no new switch; ticketing screens that are off today stay off

## Done
- Tests that fail on current main and pass with the fix.
- Run the checks CI fails most before the last push.
- PR body has "## Verified" and "## Not verified".
