Branch: claude/organiser-look-tickets-c
Size: 5 files, ~300 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Who bought, refund and sheet frame in the new look (group 5, part C) behind the Tickets switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 3 "Tickets and payouts" (screens 14-18; source: scratchpad `organiser-look-all.html`). Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4EventsV2.tsx`, and the CSS-only skin `src/modules/organiser/p3/v2/look.css`. MONEY SCREEN: LOOK ONLY. Every number, read, command (ticket_* RPCs, ticket-refund-night, Stripe onboarding, series_command_p5) and route stays exactly as today. LOOK-ONLY CSS skin, same method as the Editor look (`v2/look.css`): no markup moves. Files: `tickets/StackSheet.tsx` (frame used by every ticket sheet), `tickets/TicketsEntry.tsx` (710 lines: orders list, who bought), `tickets/RefundSheet.tsx`, `tickets/SalesReport.tsx`. Switch `organiserLookTickets` comes from part A; if not yet on main add the identical line to `src/lib/featureFlags.ts`.

## What main lacks
- Sheet frame, orders list and Refund sheet use old p3-*/r4-* styling with #C2410C. -- grep: tix-look

## Files
0. Inventory first, commit as `docs/design/organiser-look-tickets-c-INVENTORY.md`: every CSS class and inline style on StackSheet, TicketsEntry (orders tab, buyer row, sell-at-the-door / door seats if present, empty), RefundSheet, SalesReport that touches colour, size, radius or font, with file:line, and what the new look sets; list GAPs; coverage count.
1. NEW `src/modules/organiser/p3/tickets/look.css`: ALL rules scoped under `.tix-look` (second class on the same node; no `!important`).
2. EDIT `StackSheet.tsx`: import `./look.css`; add `tix-look` to the sheet panel only when `flags.organiserLookTickets`. Flag OFF = identical.
3. EDIT `TicketsEntry.tsx`, `RefundSheet.tsx`, `SalesReport.tsx` only if a root needs the class (they may inherit it via StackSheet; keep the diff minimal).
4. NEW `tickets/__tests__/ticketsLookC.test.tsx`: TESTS FIRST. Flag on: sheets carry `tix-look`; flag off: absent and DOM snapshot equals today. Read look.css as text: no `#C2410C`, no `!important`. Faces: orders empty, orders with buyers, refund sheet (full, partial, already refunded, error), sales report.

## Mockup shapes to match by CSS alone
- Who bought (17): headline "N buyers", rows name + "N tickets &middot; &pound;X" + chevron, 56px rows, 1px #e4dbd2 separators.
- Refund (18): headline "Refund NAME?", sub with amount and who is told, primary button "Refund &pound;X" (same command, same amounts), quiet button "Keep the tickets".
Where today has extra controls (filters, search, resend, sell at the door), they stay in the same look.

## Must hold
Refund amount, command and confirm step unchanged. Nothing hidden. Rows keep >= 44px targets.

## Do not touch
supabase/**, workflows, scripts/**, .env*, ticketsApi/ticketModel, refund logic, `model.ts`, parts A, B, D files, tab bar (group 6), Teacher/DJ dashboards.

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15, colour #1d0a03 set explicitly on every h1/h2 (global `h2` colour is light; see docs/briefs/organiser-look-night-h2.md); sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; tag ok bg #e2f4ea text #17663f, tag warn bg #fde8dc text #8a3510. Tap targets >= 44px in explicit px (phone html font-size ~13.5px). HTML entities (`&mdash;`, `&rsquo;`, `&pound;`) in JSX. Never the old accent #C2410C.

## Done when
Tests written first and seen red; then the vitest dirs named above green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Final commit subject ends `[worker-done <ticket>]`. Run `npx vitest run src/modules/organiser/p3/tickets`. Title `feat(organiser): Who bought and refund new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`.
