# Inventory: Tickets tab, new look (group 5, part A)

Switch: `organiserLookTickets` (OFF = Tickets tab exactly as today). Money screen: LOOK ONLY. Paths under `src/modules/organiser/p3/r4/`.
Verdict: KEEP = same data/command, restyled. GAP = works today, mockup 14-18 does not draw it; kept as an extra row or small line. Nothing dropped.

| # | Item | Where (file:line) | Verdict |
|---|------|-------------------|---------|
| 1 | Loading skeleton (whole tab, event list loading) | R4Tickets.tsx:187 `r4-tix-loading` | KEEP (white skeleton) |
| 2 | Failed (event list), "We could not load tickets", Try again `r4-tix-retry` | R4Tickets.tsx:188, 78-85 | KEEP as hero card, same words, same retry |
| 3 | No page / no event card, link "Find or create a page" or "Add a night" `r4-tix-noevent` | R4Tickets.tsx:189-196 | GAP: hero card, one big link button |
| 4 | Ticketing off `r4-tix-off` | R4Tickets.tsx:198-199 | GAP: hero card, words unchanged |
| 5 | Body loading `r4-tix-loading` + NightPick | R4Tickets.tsx:128 | KEEP |
| 6 | Body error (Failed keeps NightPick; retry refetches types + summary, data kept) | R4Tickets.tsx:127 | KEEP |
| 7 | NightPick select `r4-tix-pick`, aria-label, `c.choose`, option names | R4Tickets.tsx:20-35 | GAP: quiet row, still a real select |
| 8 | StripeStatusCard (3 kinds not_started / half / waiting; ids stripe-status-card, -title, -body, -bar, -go; navigate P3_TICKET_PATHS.getPaid) | StripeStatusCard.tsx:8-25 | KEEP: hero card in the new look (V2 view), same model and navigate |
| 9 | Title h1 `m.title` | R4Tickets.tsx:122 | KEEP: h1 is the night date when there is one, name moves to kicker (as R4NightV2) |
| 10 | Pill `r4-tix-pill` (word, tone) | R4Tickets.tsx:123 | GAP: tag (ok / warn colours) |
| 11 | When line `r4-tix-when` | R4Tickets.tsx:125 | KEEP: small line |
| 12 | Big number `m.big.sold` `r4-tix-big`; "of N sold" or "sold" | R4Tickets.tsx:130-135 | KEEP: 72px number, label "tickets sold", "of N sold" small line |
| 13 | Progress bar `r4-tix-bar` (pct, aria-label) | R4Tickets.tsx:136-138 | GAP: small thin bar |
| 14 | Price and batches link `r4-tix-batches` -> P3_PATHS.eventPrices | R4Tickets.tsx:143 | KEEP: row, and the ONE big button (no share handler exists on this screen) |
| 15 | Batch line `r4-tix-batch-line` (`openWhy ?? line`) | R4Tickets.tsx:148-151 | GAP: small line under row |
| 16 | Open now `r4-tix-open-now` (disabled with openWhy or opening; setTicketStatus on_sale; invalidates types + summary) | R4Tickets.tsx:152-154, 107-124 | KEEP: quiet button, same command |
| 17 | Open error line `role=alert` ("We couldn't open it...") | R4Tickets.tsx:157 | KEEP: red line |
| 18 | Who bought `r4-tix-who` + `m.who` -> sheet 'all' (TicketsEntry startOn orders) | R4Tickets.tsx:159-163, 189-192 | KEEP: row |
| 19 | Money and payouts `r4-tix-money` + `m.money` (owner with money only) -> money sheet | R4Tickets.tsx:164-170 | KEEP: row |
| 20 | Hint "You see counts. The owner sees the money." when `m.money` is null | R4Tickets.tsx:173 | GAP: small line |
| 21 | Money sheet `r4-tix-sheet-money`: Taken / Refunded / Booking fees (totalsOf), "Payout date and amount: coming soon." | R4Tickets.tsx:174-184 | KEEP: same StackSheet, same numbers |
| 22 | Orders sheet (TicketsEntry startOn orders, onOrdersClose) | R4Tickets.tsx:186-189 | KEEP |
| 23 | Empty: headline "No tickets yet", lead, + Add a ticket `r4-tix-add` (disabled with `m.addWhy`), `r4-tix-add-why`, sheet `r4-tix-sheet-all` (TicketsEntry) | R4Tickets.tsx:38-62 | KEEP: headline "Add your first ticket", same lead, same button and sheet |
| 24 | Empty: Stripe card + NightPick above | R4Tickets.tsx:45-46 | KEEP |
| 25 | DraftTicketsCard `r4-tix-draft-card`: heading + line, Put live `r4-tix-put-live` -> StatusSheet, toast, invalidate types | DraftTicketsCard.tsx:14-52 | KEEP: card in the new look, same sheet and command |
| 26 | cancelled night / past night / zero sold / role without money | r4TicketsModel.ts (no change) | KEEP (model untouched) |

Coverage: 26 items, 26 kept or moved (9 GAPs shown as rows or small lines: 3, 4, 7, 10, 13, 15, 20, plus no-event and off in 3/4), 0 dropped.
Share: there is no share handler on this screen today, so the big button is "Price and batches" (no new command).
