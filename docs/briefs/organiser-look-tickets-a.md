Branch: claude/organiser-look-tickets-a
Size: 5 files, ~380 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Tickets tab (next night, sales off, empty, payout card) in the new look (group 5, part A) behind a new switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 3 "Tickets and payouts" (screens 14-18; source: scratchpad `organiser-look-all.html`). Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4EventsV2.tsx`, and the CSS-only skin `src/modules/organiser/p3/v2/look.css`. MONEY SCREEN: LOOK ONLY. Every number, read, command (ticket_* RPCs, ticket-refund-night, Stripe onboarding, series_command_p5) and route stays exactly as today. Parts B (Get paid), C (buyers, refund) and D (prices, promo) are separate briefs; this part is only the Tickets tab `R4Tickets.tsx`, `DraftTicketsCard.tsx` and `StripeStatusCard.tsx`.

## What main lacks
- No `organiserLookTickets` switch. `R4Tickets.tsx` (203 lines) renders the old r4-* look: NightPick select, title/pill/when, big "N of M sold" with bar, rows (Price and batches + batch line + Open now, Who bought, Money and payouts), money sheet, Empty (No tickets yet, + Add a ticket, DraftTicketsCard), Failed, no-event, off. `StripeStatusCard.tsx` (26 lines) is an outlined #C2410C card. -- grep: organiserLookTickets

## Files
0. Inventory first, commit as `docs/design/organiser-look-tickets-a-INVENTORY.md` BEFORE building: every field, state, row, button, sheet and message on R4Tickets.tsx, r4TicketsModel.ts, DraftTicketsCard.tsx, StripeStatusCard.tsx with file:line, and keeps/moves/drops. List GAPs (works today, mockup does not draw it: NightPick, pill, progress bar, batch line + Open now, money sheet, "owner sees the money" hint, draft card, Failed, no-event, off). Nothing is dropped; undrawn items become extra rows or small lines. End with coverage count.
1. EDIT `src/lib/featureFlags.ts`: `organiserLookTickets: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_TICKETS === 'true'`, 2-line comment (OFF = Tickets tab exactly as today). Parts B, C, D reuse this switch.
2. NEW `r4/R4TicketsV2.tsx`: same data as `Body`/`Empty` today (NO new reads, NO model change). All styles INLINE.
3. NEW `r4/StripeStatusCardV2.tsx` (or an inline-style branch inside the existing card): same model `r4StripeCardOf`, same navigate target and test ids `stripe-status-card`, `stripe-card-title`, `stripe-card-body`, `stripe-card-bar`, `stripe-card-go`.
4. EDIT `r4/R4Tickets.tsx` and `r4/DraftTicketsCard.tsx`: after all hooks, `if (flags.organiserLookTickets)` render the V2. Hook order stable.
5. NEW `r4/__tests__/r4TicketsV2.matrix.test.tsx`: TESTS FIRST (red, then build).

## The faces
- Sales off / payouts not set up (mockup 14): hero card, headline "Turn on ticket sales", sub "People can&rsquo;t buy tickets for your nights yet. You need a payout account.", ONE big button "Set up payouts" -> same `P3_TICKET_PATHS.getPaid` navigation. Use the model's real title/body/button words when the model gives them (the model wins over the mockup words; the mockup gives the shape).
- Selling (mockup 15): kicker = night name and full-weekday date, BIG number = tickets sold (same value as `m.big.sold`), label "tickets sold" (keep "of N sold" and the progress bar as a small line when `m.big.of` is not null), ONE big button "Share this night" ONLY if a share handler exists today for this night on this screen; if none exists today, the big button is "Price and batches" (do not invent a share command). Rows: Price and batches (+ batch line, Open now with its disabled reason and error line), Who bought (+ `m.who`), Money and payouts (+ `m.money`; same sheet, same numbers), and the "You see counts. The owner sees the money." hint for roles without money.
- NightPick stays (a real select) as a quiet row when more than one night. Pill stays as a tag.
- Empty (no tickets yet): headline "Add your first ticket", sub as today, big button "+ Add a ticket" disabled with `m.addWhy` as today, DraftTicketsCard in the new look under it.
- Loading, error (Failed, retry keeps the data), no event, no page, ticketing off, cancelled night, past night, zero sold, role without money behave as today.

## Must hold
Same reads, commands, routes, test ids. Every empty state says what the person can do. A control that cannot work is disabled with a reason.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4TicketsModel.ts, r4StripeCardModel.ts, money files, ticketsApi, `tickets/*` (parts B-D), tab bar (group 6), Teacher/DJ dashboards.

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15, colour #1d0a03 set explicitly on every h1/h2 (global `h2` colour is light; see docs/briefs/organiser-look-night-h2.md); sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; tag ok bg #e2f4ea text #17663f, tag warn bg #fde8dc text #8a3510. Tap targets >= 44px in explicit px (phone html font-size ~13.5px). HTML entities (`&mdash;`, `&rsquo;`, `&pound;`) in JSX. Never the old accent #C2410C.

## Done when
Tests written first and seen red; then the vitest dirs named above green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Final commit subject ends `[worker-done <ticket>]`. Run `npx vitest run src/modules/organiser/p3/r4`. Table-driven matrix: every face x flag on/off, plus cancelled, draft, past, zero sold, one night vs many, owner vs non-owner role, stripe card kinds. Title `feat(organiser): Tickets tab new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`.
