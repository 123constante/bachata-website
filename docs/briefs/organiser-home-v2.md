Branch: claude/organiser-home-v2
Size: 5 files, ~400 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Organiser Home v2 (one card, one button, next 3 nights) behind a new switch, OFF

Owner "build this" 2026-12-01 on the Home mockup v2 (https://claude.ai/artifact/HiMLDAe9q85p9hzCQm3iAo, screens 1-5). Work on a NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` first (it wins over design-density on this screen) and `plans/organiser-home-situations.md` if you can reach it (S1-S5).

## What main lacks
- No Home v2: grep -rn organiserHomeV2 src returns nothing; there is no flag, no R4HomeV2.tsx, no r4HomeV2Model.ts.
- Home still shows a money tile (r4Model.ts:53 moneyTileOf) and no sales-off hero card; Home never lists the next 3 nights with sold counts.

Today:
`src/modules/organiser/p3/r4/R4Home.tsx` (`R4Home`, l.280+) is the Home organisers see. It shows title, tiles (incl. a money tile from `r4HomeOf` in `r4Model.ts:53`), StripeStatusCard, going list, links, waiting list, teach and classes cards, in #C2410C + Inter. Reads you reuse (no new RPC): `useEventChoice`, `usePastNights`, `fetchDoorNight(seriesId, occurrenceId)` (`dash/pastNights.ts`, = ticket_door_list_v3: `totalCount` sold, `inCount` came in), `homeClockOf`, `nightLinkOf`/`shareText`/`captionOf`, `P3_PATHS.eventDoor`, `P3_PATHS.createFor`, `useStripe` + `stripeStateOf` (sales ON = state `connected`), `P3_TICKET_PATHS.getPaid`.

## Files
0. Write INVENTORY.md first (work notes, not committed): every field, state and option Home shows today in R4Home.tsx, r4Model.ts and the admin app, file:line cited, and which of them the 5 faces keep, drop or move; list GAPs. End the PR body with the coverage count (kept+dropped+moved = total).
1. EDIT `src/lib/featureFlags.ts`: add `organiserHomeV2: import.meta.env.VITE_ENABLE_ORGANISER_HOME_V2 === 'true'` with a 2-line comment (OFF = Home exactly as today). Needs organiserTicketing.
2. NEW `src/modules/organiser/p3/r4/r4HomeV2Model.ts`: pure `r4HomeV2Of(input)` returning the card + list for the 5 faces below. Table-driven, no React.
3. NEW `src/modules/organiser/p3/r4/R4HomeV2.tsx`: renders the model. All styles INLINE (no css file): white card, 1px #e4dbd2 border, 20px radius, button #f0703a with #1d0a03 text, min-height 52px, kicker colour #a8461a, big number 72px bold, list rows min-height 56px, light only. Fonts: use the existing p3 font (do not add a font load).
4. EDIT `src/modules/organiser/p3/r4/R4Home.tsx`: at the top of `R4Home` body after hooks, `if (flags.organiserHomeV2) return <R4HomeV2 .../>` passing what it needs; flag OFF = byte-identical behaviour. Keep hook order stable (the switch must not sit before a hook).
5. NEW `src/modules/organiser/p3/r4/__tests__/r4HomeV2.matrix.test.tsx`: TESTS FIRST (write and run red, then build).

## The 5 faces (the mockup is the source)
- No nights: card "Add your first night" / sub "It takes about two minutes." / button "Add a night" -> `P3_PATHS.createFor`. List: "No nights yet."
- Sales off (Stripe not connected, role can set up payouts per `canSetUpPayouts`): hero card FIRST, every visit: "Turn on ticket sales" / "People can't buy tickets for your nights yet." / button "Turn on ticket sales" -> `P3_TICKET_PATHS.getPaid(orgId)`. Each listed night shows tag "Sales off". Roles that cannot set up payouts: skip this card, show the selling face with no numbers.
- Selling (night coming, sales on): kicker "<name> · <weekday day month>", BIG number = tickets sold for that night, label "tickets sold", button "Share this night" (existing share; disabled with a reason when draft or no link, as today).
- Tonight: kicker "Tonight · <name>", big tickets sold, sub "Doors open at <time>." (omit if no time), button "Open door scanner" -> `P3_PATHS.eventDoor`.
- Day after: kicker "Last night · <name>", big number = came in, label "came in", sub "<N> tickets sold." (omit when no read), button "Share your next night" (or "Add your next night" when none).
- Under the card, "Next 3 nights": the next 3 upcoming non-cancelled nights across all events, soonest first: weekday + day number, name, and "<n> sold" (one `fetchDoorNight(seriesId, occurrenceId)` per row, max 3; no read = show no count, NEVER 0). Sales off = tag instead of count.
- NO money anywhere (drop the money tile, money read and money error line on this screen). Tickets only.
- Keep on this screen only: the card, the list, and the existing `useNoPageRedirect` / loading skeleton / error handling. Waiting list, teach/classes cards and Stripe card stay OFF this screen for now (they stay on Home with the flag off).

## Must hold
- Count must match the Tickets tab: same source (`fetchDoorNight` totalCount for the night), same number. Test it with one shared fixture.
- Past nights, cancelled nights, draft nights are never in the list. 0 sold shows "0 sold", only a failed read hides the count.
- Typed input is not involved. A failed read never blanks the card: card still shows its button.
- Tap targets >= 44px (use explicit px; html font-size is ~13.5px on phones, rem runs small).
- HTML entities (`&mdash;`, `&rsquo;`) or `\u` escapes in JSX, never raw curly quotes.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4Model.ts, money files, other r4 screens, Teacher/DJ dashboards.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; lint chain for touched files. PR body from template with a "Verified on real data" block (honest "Not verified": real prod shapes are walked by the orchestrator). Title `feat(organiser): Home v2 one card, one button, next 3 nights (flag VITE_ENABLE_ORGANISER_HOME_V2 off)`.
