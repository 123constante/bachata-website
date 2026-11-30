Branch: claude/gig-poster-s3-home
Size: 5 files, 380 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S3 -- after-pay Home in the poster look (flag OFF)

S1 (poster top bar + torn strip, website#2607) and S2 (PosterStubs, website#2605) are on main. This slice builds the Home screen a buyer sees right after paying: `/app/home?o=<order>`, poster look, cases A-H of the spec. Behind the existing switch `GIG_POSTER_ENABLED` (src/modules/dancer-app/shell/gigPosterFlag.ts). Flag off = Home exactly as today.
Read this brief with `git fetch origin brief/gig-poster-s3-home && git show FETCH_HEAD:docs/briefs/gig-poster-s3-home.md`. Spec (look, CSS and mockup markup VERBATIM, cases A-H): `git fetch origin brief/gig-poster-s2-stubs && git show FETCH_HEAD:docs/design/gig-poster-part1.md`. NEVER run `gh api`.

## What main lacks
- A poster Home for the after-pay landing -- grep: PosterHome

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHome.tsx` (new)
- `src/modules/dancer-app/screens/home/poster/posterHome.css` (new; every rule under `.dancer-app[data-look="poster"]`)
- `src/modules/dancer-app/screens/home/HomeScreen.tsx` (wiring only, a few lines)
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHome.test.tsx` (new)

## Build
1. Wiring (HomeScreen.tsx): when `GIG_POSTER_ENABLED && flags.publicTicketing && !TICKET_TEASER_ENABLED` AND the URL has a valid order id `?o=` (use the SAME check useTicketCard uses: `isOrderId`; import it, never copy it), render `<PosterHome .../>` instead of the Layout C / A / B body. Lazy-load it like `HomeTicket` (`lazyWithRetry`, `Suspense fallback={null}`) so the poster code stays off the first load. Otherwise nothing changes.
2. Data: ONLY reads Home already does. Ticket state = `useTicketCard()` (screens/tickets/useTicketCard.ts) -- reuse, never copy. Event name/date = `CardTicket.eventTitle` / `eventDate`. NO venue line (no existing read gives it). NO start time (owner rule). Profile line = the same `profileProgress(...)` call homeOptionB.tsx uses (import the helper it imports). Nights attended = the `went` number HomeScreen already passes to HomeCView. Rate = the `rate` node HomeScreen already builds (RateNudge) -- pass it in as a prop.
3. Cases (mockup markup in the spec, port the look exactly):
   - `tickets` all valid: hero with red "Booked" stamp + event name (long names wrap: class `ename long` when > 40 chars) + date in full weekday words (existing London date formatter, e.g. the one TicketCard uses), then `<PosterStubs tickets={...}/>`, then ONE profile line when progress < 100 (A, B1, B2, C), none at 100 (H).
   - `tickets` with a refunded one (F): stubs as S2 draws them; hint line "Ticket N was refunded to your card. Ticket M still gets you in." only when at least one stays valid. Use `stubStatusAt` from PosterStubs.tsx, never a second status rule.
   - all used / passed (G): no Booked stamp, kicker "Last night out" style from the spec, stubs, then `rate` node, then the nights-attended row when `went` is a number.
   - `loading` / `pending` / `processing` (D): no stamp, no QR, spinner box `role="status"` with the spec words ("Confirming your payment&hellip;" + "Do not pay again"), ghost stub via `<PosterStubs ghost .../>` or the spec's ghost markup.
   - `failed` (E): `role="alert"` box, spec words, "Try again" links to `/event/<eventId>` when eventId is set (else hide it), "Get help" links to the existing help route (grep how TicketCard / the thanks page link help; reuse that path constant).
   - `paid_email` / `none` / `qr_error`: plain poster box with the SAME words homeTicket.tsx `rowLine` gives (import or move nothing; if `rowLine` is not exported, export it from homeTicket.tsx -- that is a 5th file, allowed, one-word change). `qr_error` keeps a Try again button calling `retry`.
4. Cancelled night: stub shows S2's "Cancelled" stamp + `ticketStatusLine` line; ALSO show "The organiser will be in touch about refunds" ONLY if TicketCard shows that line for event_cancelled (reuse its copy constant; never new copy).
5. Tap targets >= 44px in px (html font-size is ~13.5px on phones). HTML entities in JSX. No dark-mode override (poster stays light).
6. Do NOT build: after-party box, "Send to a friend", search, countdowns.

## INVENTORY.md / coverage
Coverage matrix = table-driven test in PosterHome.test.tsx: one row per case A, B1 (3 folded), B2 (fan out by click), C (53-char name), D (loading AND pending AND processing), E (failed with and without eventId), F (1 of 2 refunded), G (used + rate node + went), H (profile 100%), cancelled night, paid_email, none, qr_error (retry called). Each row asserts: Booked stamp present/absent, number of QR images, profile line present/absent, the status/alert role. Plus wiring rows in the same file: flag on + valid ?o= renders PosterHome; flag on + no ?o= renders the old Home; flag off + ?o= renders the old Home. Mock useTicketCard; real data shapes: 1 line per order, ticket type "WALK General entry" / "All Activities + Party", event "Bachata Lounge".

## Do not touch
PosterStubs.tsx/.css (S2), gigPoster.css / DancerAppShell.tsx (S1), TicketCard.tsx, ticketCardStatus.ts, useTicketCard.ts, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (main has 3 known errors in ticketPickerB1.test.tsx: ignore those only); `npx vitest run src/modules/dancer-app/screens/home` green (paste output); PR opened on the Branch above, body from the PR template, "Not verified: browser walk (planner runs it)".
