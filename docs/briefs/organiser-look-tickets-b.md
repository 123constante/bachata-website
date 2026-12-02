Branch: claude/organiser-look-tickets-b
Size: 4 files, ~300 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Get paid (payout set-up) screens in the new look (group 5, part B) behind the Tickets switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 3 "Tickets and payouts" (screens 14-18; source: scratchpad `organiser-look-all.html`). Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4EventsV2.tsx`, and the CSS-only skin `src/modules/organiser/p3/v2/look.css`. MONEY SCREEN: LOOK ONLY. Every number, read, command (ticket_* RPCs, ticket-refund-night, Stripe onboarding, series_command_p5) and route stays exactly as today. This part is the Get paid screens only: `src/modules/organiser/p3/tickets/GetPaid.tsx` (471 lines: GetPaidStart, GetPaidScreen, GetPaidRow, connect return), mounted at `tickets/get-paid`/`you/get-paid`. The switch `organiserLookTickets` is created by part A (`claude/organiser-look-tickets-a`); if it is not yet on main, add it exactly as: `organiserLookTickets: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_TICKETS === 'true'` in `src/lib/featureFlags.ts` (the merge will see an identical line).

## What main lacks
- `GetPaid.tsx` renders old p3-* classes (p3-card, p3-btn, p3-note, p3-warn, p3-error, p3-stat-n) with the old accent and inline styles (13 `style=`). No new look. -- grep: organiserLookTickets

## Files
0. Inventory first, commit as `docs/design/organiser-look-tickets-b-INVENTORY.md`: every state, text, button and link in GetPaid.tsx, connectReturn.ts, gateCopy.ts, youTickets.tsx with file:line (not started, in progress, needs more info, connected, return from Stripe, error, role without access, the You-tab row), what the new look keeps. End with coverage count.
1. NEW `src/modules/organiser/p3/tickets/GetPaidV2.tsx`: same props, hooks, commands and navigation as `GetPaid.tsx`, rendered in the new look with INLINE styles. Preferred shape: extract nothing; GetPaid.tsx after all hooks does `if (flags.organiserLookTickets) return <GetPaidV2 .../>` for each exported screen (Start, Screen, Row).
2. EDIT `GetPaid.tsx` for the branch above (flag OFF = byte-identical).
3. NEW `tickets/__tests__/getPaidV2.matrix.test.tsx`: TESTS FIRST.

## The faces
- Not set up (mockup 14 shape): headline "Turn on ticket sales" or the model's existing headline, sub in plain words, ONE big button (the existing "Set up payouts" action: same Stripe onboarding call, same return URL).
- In progress / needs more: kicker + plain line saying what is missing (same data), one big button "Continue".
- Connected: tag ok "Payouts on", quiet lines as today; no big button needed.
- Error and retry: message stays, typed input never lost, button re-enabled.
- Role without access: same words as today. Return from Stripe (connectReturn) behaves as today.
- The You-tab "Get paid" row (`GetPaidRow`) keeps its place and test ids; only its look changes.

## Must hold
No new reads, no change to Stripe onboarding or the connect-return handling. No amounts invented.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `tickets/data.ts`, `model.ts`, connectReturn.ts logic, the R4 Tickets tab (part A), buyers/refund (part C), prices/promo (part D), tab bar (group 6), Teacher/DJ dashboards.

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15, colour #1d0a03 set explicitly on every h1/h2 (global `h2` colour is light; see docs/briefs/organiser-look-night-h2.md); sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; tag ok bg #e2f4ea text #17663f, tag warn bg #fde8dc text #8a3510. Tap targets >= 44px in explicit px (phone html font-size ~13.5px). HTML entities (`&mdash;`, `&rsquo;`, `&pound;`) in JSX. Never the old accent #C2410C.

## Done when
Tests written first and seen red; then the vitest dirs named above green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Final commit subject ends `[worker-done <ticket>]`. Run `npx vitest run src/modules/organiser/p3/tickets`. Matrix: every state x flag on/off x role. Title `feat(organiser): Get paid new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`.
