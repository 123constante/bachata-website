Branch: claude/organiser-look-tickets-d
Size: 5 files, ~280 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Prices, early bird, promo codes and the Tickets editor tab in the new look (group 5, part D) behind the Tickets switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 3 "Tickets and payouts" (screens 14-18; source: scratchpad `organiser-look-all.html`). Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4EventsV2.tsx`, and the CSS-only skin `src/modules/organiser/p3/v2/look.css`. MONEY SCREEN: LOOK ONLY. Every number, read, command (ticket_* RPCs, ticket-refund-night, Stripe onboarding, series_command_p5) and route stays exactly as today. LOOK-ONLY CSS skin, no markup moves. Files: `tickets/TypeSheet.tsx` (619), `tickets/PriceSteps.tsx` (292), `tickets/promo/PromoSection.tsx` (382), `v2/TicketsV2.tsx` (529). Switch `organiserLookTickets` comes from part A; if not on main add the identical line. Part C creates `tickets/look.css` (class `tix-look` on the sheet frame); if it is on main, ADD rules to it; if not, create `tickets/look-prices.css` scoped under `.tix-look` and `.tix-look-page` and say so in the PR.

## What main lacks
- Price sheets, steps, promo section and the editor Tickets tab use old styling and #C2410C (PriceSteps and TypeSheet carry inline styles). -- grep: tix-look

## Files
0. Inventory first, commit as `docs/design/organiser-look-tickets-d-INVENTORY.md`: every class and inline style that touches colour, size, radius or font in the four files, file:line, what the new look sets; GAPs; coverage count.
1. NEW or EDIT CSS as above, all rules scoped (`.tix-look`, `.tix-look-page`), no `!important`.
2. EDIT `TypeSheet.tsx`, `PriceSteps.tsx`, `PromoSection.tsx`, `TicketsV2.tsx`: add the scope class only when `flags.organiserLookTickets`; where an inline style carries #C2410C or old sizes, switch it behind the flag (a ternary on the flag), never for flag off.
3. NEW `tickets/__tests__/ticketsLookD.test.tsx`: TESTS FIRST. Flag on/off per screen; no #C2410C in the new CSS; faces: price steps (early bird, standard, door), type sheet (free, paid, course preset), promo (none, list, add, error), TicketsV2 (no tickets, batches, sold out, draft).

## Mockup shapes (16)
Headline "Prices"; rows name + sub + price (&pound;8, &pound;12, &pound;15); quiet button "Add a promo code". Where today has more controls (batches, early-bird dates, limits, remove) they stay in the same look.

## Must hold
Price math, early-bird logic, promo validation, save commands untouched. Saving an untouched record sends no command. Typed input never lost on error.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `model.ts`, `earlyBird.ts`, `promoModel.ts`, `promoApi.ts`, ticketsApi, parts A-C files (except adding rules to look.css), tab bar (group 6), Teacher/DJ dashboards.

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15, colour #1d0a03 set explicitly on every h1/h2 (global `h2` colour is light; see docs/briefs/organiser-look-night-h2.md); sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; tag ok bg #e2f4ea text #17663f, tag warn bg #fde8dc text #8a3510. Tap targets >= 44px in explicit px (phone html font-size ~13.5px). HTML entities (`&mdash;`, `&rsquo;`, `&pound;`) in JSX. Never the old accent #C2410C.

## Done when
Tests written first and seen red; then the vitest dirs named above green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Final commit subject ends `[worker-done <ticket>]`. Run `npx vitest run src/modules/organiser/p3/tickets src/modules/organiser/p3/v2`. Title `feat(organiser): Prices and promo new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`.
