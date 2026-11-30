## Summary
- **What changed:** `checkoutOriginOk` now also accepts an event's own sub-address origin. The pattern is exactly `^https://[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.bachatacalendar\.co\.uk$`: one label, https, no port. `eventHostForwardUrl` no longer forwards `/tickets/thanks` (and `/tickets/thanks/`) from an event host to www.
- **Why (P254):** www/apex `/event/<id>` 301s to `https://<label>.bachatacalendar.co.uk/`, and the B1 ticket page opens there. On that host the origin check was false, so Continue stayed grey with "Checkout only works on bachatacalendar.co.uk, not on this preview." There have been no prod ticket orders since 2026-11-23 23:19 UTC.
- **Return links:** this PR takes the brief's PREFERRED option. The sub-address now serves `/tickets/thanks`, so `success_url = <sub-address>/tickets/thanks` keeps the order id in that origin's sessionStorage. `cancel_url` stays `/` or `/<night>` on the sub-address with `?tickets=cancelled`. There is no copy change and no flag.
- **Regex vs `app/lib/eventSubdomain.ts`:** this PR keeps one regex in `ticketCheckoutModel.ts`, as the brief allows. `parseEventHost` takes host strings, not origins, and it has a no-dash label rule, so it is not the same check. Look-alikes stay refused: `x.bachatacalendar.co.uk.evil.com`, `evilbachatacalendar.co.uk`, `a.b.bachatacalendar.co.uk`, `http://`, a port, uppercase, and a leading or trailing dash.
- **Admin half:** the edge function CORS and return-URL allow-list is a separate PR on `fix/checkout-event-subdomain-admin`. Checkout from a sub-address completes only once both halves are live.

## Verified on real data
- Shapes surveyed: prod read-only, counts only. Coco Loco (`50e3f690-93b3-40ba-90c3-4e238fb0a3ca`) has slug `cocoloco` and 3 ticket types, all `on_sale`, series-wide, with no sales window. The last ticket order was 2026-11-23 23:19 UTC. All 709 one-label event slugs in `event_series_p5` match the new origin regex (0 misses).
- Checks run: new `checkoutEventSubdomain.matrix.test.ts` has 33 cases. Against the unfixed code it had 9 FAIL and 24 pass; after the fix it is 33/33. All ticket and `app/lib` suites pass (47 files, 1210 tests). `tsc --noEmit` has 0 errors. `check:mojibake` is clean. `npm run lint` has 4 links red (`check:onboarding-write-doors`, `check:no-social-word`, `lint:architecture`, `check:rpc-typing`); the last three are proven identical on `main`, and the onboarding failures name only unrelated organiser files. Local SSR build with prod flags (public ticketing, picker B1, price steps, early bird) and the prod anon read key: on origin `https://cocoloco.bachatacalendar.co.uk`, the bar shows Buy tickets and the picker lists the 3 types. With 1 ticket picked, Continue is enabled and the preview reason is absent. `/tickets/thanks` on the sub-address returns 200 with robots `noindex,nofollow` and renders "Checking your order". `/2-dec?tickets=cancelled` stays on the sub-address. `/festivals` there still 302s to www.
- NOT verified: a real Stripe checkout end to end. The checkout POST was blocked in the walk on purpose (no order writes), and the edge function still needs the admin half. The live prod sub-address and the Vercel preview were not reachable from the sandbox (proxy 403), so there is no preview URL here. CI checks on the PR were not seen.

## Phone QA
- Sizes checked: 390x844 (Playwright, isMobile)
- Walked: cocoloco sub-address event page, Buy tickets, B1 picker (3 types, add 1, Continue enabled), /tickets/thanks on the sub-address, /2-dec?tickets=cancelled
- Not verified: real phone; Stripe return with a real order id; 360x640

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAQY8i4FcYhuiyA9Ze
