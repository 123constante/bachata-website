Branch: claude/organiser-look-night
Size: 5 files, ~380 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Night page (one night) in the new look (group 4, part A) behind a new switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control as extra rows in the same look" (2026-12-01); owner asked for people-on-sessions to stay (they did in group 3). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, screens 7, 9 and 10 (source: scratchpad `organiser-look-all.html`, lines 148-163). Contract: `docs/design/organiser-look-arc.md` (read sections 1, 2, 4, 5). Work on a NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` first. Finished examples of the look: `src/modules/organiser/p3/r4/R4EventsV2.tsx`, `R4HomeV2.tsx` (use the same inline tokens). Part B (door scanner, guest list, raffle) and part C (edit night, editor v2) are separate briefs; this part is only the Night page and its Cancel sheet.

## What main lacks
- No `organiserLookNight` switch. `R4Night.tsx` (188 lines) still renders the old #C2410C tile look: title/pill/when/repeat, going block, tiles (tickets, door, money), refund blocks, raffle row, rows (Tickets, Edit this night, Description and pictures, All dates, More settings), Share button, Cancel button + `R4CancelSheet`. -- grep: organiserLookNight

## Files
0. Write the inventory first, commit it as `docs/design/organiser-look-night-INVENTORY.md`, BEFORE building: every field, state, row, button, sheet and message on `R4Night.tsx`, `r4NightModel.ts`, `R4CancelSheet.tsx`, `R4NightRefund.tsx`, `P3NightGoing`, `RaffleRow`, with file:line, and which the new look keeps, moves or drops. List GAPs (works today, mockup does not draw it: money tile, going block, refund blocks, All dates, More settings, Description and pictures, Tickets row, repeat line, status pill, kept-draft return, share-disabled reason, cancel-disabled reason). Nothing is dropped; undrawn items become extra rows or small lines. End with the coverage count.
1. EDIT `src/lib/featureFlags.ts`: `organiserLookNight: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_NIGHT === 'true'`, 2-line comment (OFF = Night page exactly as today). Parts B and C reuse this switch.
2. NEW `src/modules/organiser/p3/r4/R4NightV2.tsx`: same props and same data as `Night` today (NO new reads, NO model change; take the already computed `m`, `door`, money, `plan`, `raffleNight`, `refundNights`, share handler). All styles INLINE.
3. NEW `src/modules/organiser/p3/r4/R4CancelSheetV2.tsx` only if the sheet needs the new look; same props and same command as `R4CancelSheet`.
4. EDIT `src/modules/organiser/p3/r4/R4Night.tsx`: after all hooks, `if (flags.organiserLookNight) return <R4NightV2 .../>`. Flag OFF = byte-identical behaviour; hook order stable.
5. NEW `src/modules/organiser/p3/r4/__tests__/r4NightV2.matrix.test.tsx`: TESTS FIRST (write, run red, then build).

## The faces
- Upcoming night (mockup 7): hero card: date line as title ("Thursday 10 December", full weekday), BIG number = tickets sold for that night, label "tickets sold", sub "N checked in", ONE big button "Share this night" (same share handler and same disabled reason line). Rows under it: Edit this night, Guest list, Cancel this night, plus every other working row today as extra rows (Tickets, Description and pictures, All dates, More settings). Money tile: tickets only in the hero; the money figure stays as a quiet line exactly as the model gives it (do not remove).
- Tonight (mockup 10): when the night is today and the door read is ok, the big button is "Open door scanner" -> the same door route as today; rows: Guest list, Raffle (with its existing disabled reason, e.g. opens when doors close), Share this night.
- Cancel (mockup 9): "Cancel {name}?" sheet or screen, plain line saying how many people have tickets and what happens (use the numbers the existing plan gives; if the plan has none, no invented number), big button "Keep the night", danger button "Cancel the night" -> same command and same `SendOnce`. Disabled with the model's reason when `m.cancel.on` is false.
- Cancelled night, draft night, past night, night with no tickets sold (number 0, line says "No tickets sold yet"), repeating night (repeat line stays), loading, and error states behave as today.
- Refund blocks for recently cancelled nights, the going block (`P3NightGoing`) and the raffle row render as today inside the new look.

## Must hold
Same reads, same commands, same routes and deep links, same kept-draft return. The big number equals what the old tickets tile showed. Every empty state says what the person can do. A control that cannot work is disabled with a reason. Tap targets >= 44px in explicit px (phone html font-size ~13.5px).

## Tokens (exact, same as Events/Create)
muted text #5f5248; headline 28px/700 line-height 1.15; sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger button white with red text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; HTML entities (`&mdash;`, `&rsquo;`, `&middot;`) in JSX.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4NightModel.ts, r4MoneyModel.ts, money files, `useSendOnce`/command files, door/guest list/raffle screens (part B), edit night (part C), the tab bar (group 6), Teacher/DJ dashboards.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Table-driven matrix: every face above x flag on/off, plus: cancelled, draft, past, zero sold, repeating, door read failed, share disabled, cancel disabled. PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Title `feat(organiser): Night page new look (flag VITE_ENABLE_ORGANISER_LOOK_NIGHT off)`. Final commit subject ends `[worker-done <ticket>]`.
