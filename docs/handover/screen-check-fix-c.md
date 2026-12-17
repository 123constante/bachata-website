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

## Round 4 (dt_f6e02c2bdffc)
- Merged origin/main; item 4 (cases file as isolation seam) is already in scripts/dancer-area-isolation-allowlist.json from main, `check-dancer-area-isolation.mjs` OK.
- Items 1-3 already on the branch. tickets tests 126 passed; `npm run typecheck` 0 errors; check:mojibake ok.
- Screen-check on this head: No-tickets match. Ticket-option-3 and Several-tickets: 2 differences each (comparer own-text model, stopped: needs scripts/screen-check.mjs). Ticket-option-3-big and -close cannot run: cases file waits for "Entry"; needs scripts/screen-check.tickets.cases.mjs changed to "Show this at the door" (outside the 4-file list, stopped per brief).
- Not verified: knip, prod shapes, Vercel preview.

## Round 5 (dt_3feaa518eea2)
- Done: Home load-error (poster on) keeps the bottom tabs, header still hidden, no 16px padding override; `.hep` min-height now leaves room for the tabs. Tests in posterTicketsRoute.test.tsx (poster on: tabs, no header; off: unchanged; the on-test fails on the old shell). Door-view test asserts focus on Close and is renamed (no flag-off claim). Cases file: "Show this at the door" for -big/-close, QR placeholder exceptions, Home-error tab exceptions.
- Screen-check 390x844: Ticket-option-3-big match (1 excepted). No-tickets match. Home-error: only the 3 tab links and Try again y (756 -> 666, moved up by the 90px tabs); Try again ends at 720, fully above the tabs. Ticket-option-3, -close, Several-tickets still 2 comparer own-text differences each (needs scripts/screen-check.mjs, out of scope). Ticket-loading and two cases that cannot run were already so, untouched.
- tickets+shell vitest 213 passed. tsc: see PR.

## Verified on real data
- Shapes surveyed: none (no prod reads; fake data in screen-check cases)
- Checks run: shell + tickets vitest, screen-check 390x844
- NOT verified: knip, prod data shapes
## Phone QA
- Sizes checked: 390x844 via screen-check
- Walked: Home load error with tabs, door view
- Not verified: real device
