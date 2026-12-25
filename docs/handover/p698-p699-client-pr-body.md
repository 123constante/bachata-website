## Summary
Website half of P698 and P699 (server half: admin#3722). Brief: `docs/briefs/p698-p699-checkout-client.md`.
- **P698**: a buyer who comes back from Stripe without paying gives their own hold back, so the last tickets no longer read "Sold out" to them.
- **P699**: one `checkout_request_id` per checkout attempt, the same on every retry of the same basket. A free booking whose reply was lost answers the same order instead of booking twice.

Both buy screens share `runCheckout` and `useReleaseOnReturn` in `ticketCheckoutApi.ts`; the attempt lives in `orderStorage.ts`.

Worth a look in review:
- `fetchPublicTicketTypes` waits for a pending release (5 s at most) before it reads stock. After a full page load the event page's sticky bar reads stock before any buy screen opens, and a "Sold out" bar cannot be tapped.
- Only a hash of the basket and email is stored, never the email.
- The diff is about 20 lines over the brief's 500; most of it is the new test file.

Existing tests changed (nothing removed or loosened): the refusal table in `checkoutFixes.matrix` lists the four new reasons; `screens.matrix` waits up to 4 s for the refusal line, because `checkout_in_progress` is asked again for 3 s first.

## Verified on real data
- Shapes surveyed: read-only counts on prod. Orders: paid 40 (3 free), expired 13, refunded 2; with and without a night. Ticket types: 18 on sale (all paid, series-wide), 9 draft, 9 paused (4 free). No order has a checkout_request_id yet. The deployed ticket-checkout source lists the same replies as the brief.
- Checks run: new `ownHold.matrix` test, 31 cases over both screens (27 fail on main, all pass here); full unit suite 43313 pass, 17 fail (the same 5 files and 17 tests fail on main in this sandbox: live-database contract tests and integrityCouldNotRun); tsc 0 errors; knip; dancer-area isolation; mojibake; integrity; legacy tables and RPCs. `check:images` reports the same tags on main as here (no image touched).
- NOT verified: the real Stripe page and the live server from a browser; a real back-forward cache restore (tests only, the browser walk cannot use that cache).

## Verified
See "Verified on real data" and "Phone QA".

## Not verified
Real Stripe, live server, and a real back-forward cache restore on a phone.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll
- Walked: both buy screens in Chromium with a local fake checkout holding one last ticket. Buy, Back from Stripe, buy again, Stripe cancel link: released once each time, never "Sold out". Free ticket with a lost reply: the second tap got the same order, typed input kept.
- Not verified: a real phone, and Safari

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiC1ycyqBhCWw6uZKG5
