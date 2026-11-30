# Brief: ticket checkout works on event sub-addresses (P254, WEBSITE half)

Owner click 2026-11-30: "Fix it now". Money path: careful lane.
Size: 4 files, 250 lines
Read this brief with `git fetch origin brief/fix/checkout-event-subdomain && git show FETCH_HEAD:docs/briefs/checkout-event-subdomain.md`.
NEVER run `gh api` in this repo (it waits on a permission prompt forever).

## The bug (live, proven)
- `https://www.bachatacalendar.co.uk/event/<id>` 301s to the event's own address, e.g.
  `https://cocoloco.bachatacalendar.co.uk/`. The white ticket page (TicketPickerB1, flag on in prod) opens there.
- `src/modules/tickets/ticketCheckoutModel.ts` `CHECKOUT_ORIGINS` (line ~14) holds only apex + www, so
  `checkoutOriginOk(window.location.origin)` is false: Continue stays grey with
  "Checkout only works on bachatacalendar.co.uk, not on this preview." (TicketPickerB1.tsx:131; TicketsBlock uses the same check).
- Prod: zero ticket orders since 2026-11-23 23:19 UTC.
- The admin half (edge functions accept the sub-address for CORS + return URLs) is a separate PR on
  `fix/checkout-event-subdomain-admin`. Do not wait for it.

## The change (max 5 files / 400 lines)
1. `checkoutOriginOk` also accepts an event sub-address origin: exactly
   `^https://[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.bachatacalendar\.co\.uk$` (one label, https, no port).
   If `app/lib/eventSubdomain.ts` (`parseEventHost`, `RESERVED_LABELS`) can be imported from `src/` without
   breaking the chunk rules in `vite.config.ts`, reuse it; else keep one regex in ticketCheckoutModel.ts.
   Look-alikes (`x.bachatacalendar.co.uk.evil.com`, `evilbachatacalendar.co.uk`, `a.b.bachatacalendar.co.uk`, http) stay refused.
2. Return links. `buildCheckoutBody` uses the page origin for `success_url` (`/tickets/thanks`) and
   `cancel_url`. The order id rides in sessionStorage (orderStorage.ts), which is per origin.
   On an event sub-address, `app/lib/eventHostForward.ts` forwards every path except `/` and `/<night>` to www,
   so `/tickets/thanks` would land on www and lose the order reference.
   PREFERRED: let the sub-address serve `/tickets/thanks` (exempt it in `eventHostForwardUrl`), and prove the
   thank-you page renders there (root loader, catch-all gate `app/catchallGate*`, noindex kept).
   FALLBACK if that is not safe inside the file limit: on a sub-address send `success_url` to
   `https://www.bachatacalendar.co.uk/tickets/thanks` (page shows the paid copy without a reference) and say so in the PR.
   `cancel_url` stays on the sub-address path (`/` or `/<night>`) with `?tickets=cancelled`: both are served there.
3. Table-driven vitest: origin check (allowed + refused list above), success/cancel URLs for apex, www and a
   sub-address on `/` and on `/<night>`, eventHostForwardUrl for `/tickets/thanks`. Run new tests against the
   unfixed code first and show they fail.

## Done means
- PR on branch `fix/checkout-event-subdomain`, body from the template with "Verified on real data":
  event `50e3f690-93b3-40ba-90c3-4e238fb0a3ca` (Coco Loco, Wednesday 2 December, 3 ticket types) on
  `https://cocoloco.bachatacalendar.co.uk/`.
- No copy change except what the fallback needs. No flag. HTML entities in JSX.
