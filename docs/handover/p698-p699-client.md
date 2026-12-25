# P698 + P699 website half: handover

Brief: `docs/briefs/p698-p699-checkout-client.md` on branch `brief/p698-p699-client`. Server half: admin#3722.

## Done
- `orderStorage.ts` keeps one checkout attempt (`bc.ticketAttempt`, sessionStorage): request id, a hash of the
  basket, prices, code, night and email, and the order id once at Stripe. In memory only when storage refuses.
- `ticketCheckoutApi.ts`: `runCheckout` (both buy screens) and `useReleaseOnReturn`. `fetchPublicTicketTypes` waits for a
  pending release before it reads stock. After a full page load the event page's sticky bar reads stock before any buy
  screen opens, and a bar that says "Sold out" cannot be tapped.
- Release fires after a new page load or a back-forward cache restore, never on the page still on its way to Stripe.
- `request_mismatch` / `checkout_closed`: sent once more with a new id. `checkout_in_progress`: asked again twice, 1.5 s apart.

## Left
- Open the PR: this worker may not use `gh api`, and `gh pr create` is refused in cloud sessions (HTTP 403). The body is ready in
  `docs/handover/p698-p699-client-pr-body.md`; add the preview URL to it. No CI job has run yet.
- Owner phone test on live: Back from the real Stripe page, on iPhone Safari and Android Chrome.
- The classic page (not the picker) loses typed name and email on a full reload, as before this change.

## Checks
- tsc run on ff7bc39 (last code commit): 0 errors in branch files.
- `ownHold.matrix.test.tsx`: 27 of 31 fail on main, 31 pass here.
- Unit suite: 43313 pass, 17 fail; the same 17 fail on main in this sandbox.
