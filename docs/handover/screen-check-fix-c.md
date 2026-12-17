# Screen check fix C, round 3 handover

Done (3 files + this note): MiniTicket is one span (`b`, bare date text, `u`); poster door view (light card, "Show this at the door", red Close, focus to Close and back to the small card, Escape closes); flag-off door view unchanged; peek test mounted on `?o=` plus an absent-without-it test; new tests for the markup and the door view.

Screen-check at 390x844 (run on this head, with a scratch copy of the cases file, see below):
- No-tickets: match. Ticket-option-3-big: 1 difference (mockup placeholder text "Your QR code" in the QR box; the app draws the real QR).
- Ticket-option-3, -close, Several-tickets: geometry, fonts, colours all match; 2 differences each remain: `span "Sat 19 Dec"` missing and `button.mini` text "(none)" vs full text.

## Needs owner / another file (stopped on these, per brief)
1. Comparer text model. The spec stores the mini card's button as text "" and its span as own text "Sat 19 Dec" (own text only), but `scripts/screen-check.mjs` collects `innerText` for every element, so any container holding `b`/`u` cannot match. The mockup markup is exactly what the app now has (`<span><b>..</b>Sat 19 Dec<u>..</u></span>`). Fix is in `scripts/screen-check.mjs` (collect own text for non-leaf elements) or re-capturing the spec; not weakened here.
2. `scripts/screen-check.tickets.cases.mjs`: Ticket-option-3-big reaches on text "Entry" and Ticket-option-3-close waits for "Entry"; the mockup door card has no "Entry" (it is not in the spec), so change both to "Show this at the door". Also add an exception for `div.qr "Your QR code"` (mockup placeholder, reason: fake-data text). `TicketCard`'s `ticketTypeName` is intentionally not shown on the poster door card.
3. `model.ts` copy: "Show this at the door" is inline in TicketCard.tsx (model.ts is outside the file list).

tsc run on head: 0 errors. `npx vitest run src/modules/dancer-app`: 2520 passed. check:mojibake ok. Not verified: knip, full pre-ship, real-data shapes (no prod reads), phone walk beyond the screen-check run, Vercel preview.

## Verified on real data
- Shapes surveyed: none (no prod reads; fake data in screen-check cases)
- Checks run: tsc, dancer-app vitest, screen-check 390x844
- NOT verified: knip, prod data shapes
## Phone QA
- Sizes checked: 390x844 via screen-check
- Walked: small card, door view open and close
- Not verified: real device
