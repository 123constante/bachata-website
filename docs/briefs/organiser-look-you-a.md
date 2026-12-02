Branch: claude/organiser-look-you-a
Size: 4 files, ~160 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: bottom tabs Home, Events, Tickets, You (Team moves inside You) behind the You switch, OFF (group 6, part A)

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 4 "You and team", every screen shows the tab bar Home / Events / Tickets / You. Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 3, 4). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of how a switch is added: `organiserLookNight` / `organiserLookTickets` in `src/lib/featureFlags.ts`. LOOK AND NAVIGATION ONLY: no save, read, RPC or route changes. Every existing route keeps working.

## What main lacks
- No switch `organiserLookYou`; the 4th tab is "Team" (path `P3_PATHS.youTeam`), the mockup's is "You" (path `P3_PATHS.you`, the hub that already exists). -- grep: organiserLookYou

## Files
0. Inventory first, commit as `docs/design/organiser-look-you-a-INVENTORY.md` (new): every tab, its path, icon, current-tab rule, state and class in `R4Shell.tsx` and `r4Model.ts`, plus every place a path under `P3_PATHS.you` is linked from or rendered with the tab bar (admin app, current Website, public page where relevant); file:line, GAPs; coverage count.
1. EDIT `src/lib/featureFlags.ts`: add `organiserLookYou: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_YOU === 'true'` next to `organiserLookNight`, with a one-line comment (group 6; OFF = tabs exactly as today). If it is already on main, do not add it twice.
2. EDIT `src/modules/organiser/p3/r4/r4Model.ts`: keep the `R4Tab` type, `R4_TABS` and `R4_TAB_WORD` exactly for flag off. Add a second pure model for flag on: `R4_TABS_YOU` = home, events, tickets, you; word map with `you: 'You'`. Do not rename the existing exports.
3. EDIT `src/modules/organiser/p3/r4/R4Shell.tsx`: when `flags.organiserLookYou`, render the `R4_TABS_YOU` tabs; the You tab links to `P3_PATHS.you`, uses a person icon (circle head plus shoulders, same 24 viewBox, stroke style as the other icons), and is current for EVERY path under `P3_PATHS.you` (hub, team, switch, add, account, page). `r4TabOf` must behave exactly as today when the flag is off; with the flag on, any path starting with `P3_PATHS.you` returns `you`. Flag off = byte-identical markup and behaviour.
4. NEW `src/modules/organiser/p3/r4/__tests__/r4TabsYou.test.tsx`: TESTS FIRST. Flag off: four tabs Home, Events, Tickets, Team, Team link goes to `P3_PATHS.youTeam` (snapshot equal to main). Flag on: Home, Events, Tickets, You; You link goes to `P3_PATHS.you`; current tab is You on the hub, on `/you/team`, `/you/team/add`, `/you/switch`, `/you/account`; Events stays current on event pages; Tickets stays current on `/tickets`.

## Must hold
Routes, deep links and back buttons all work as today (`/you/team` still opens the Team list; only which tab is lit changes). A tab never links to a screen that does not exist. Tap targets >= 44px in explicit px. No raw non-ASCII punctuation in JSX (HTML entities).

## Do not touch
supabase/**, workflows, scripts/**, .env*, parts B and C files (`you/**`, `r4/R4Team*`, `team/**`), money screens, Teacher/DJ dashboards.

## Tokens (exact)
Tab text 12px/600, muted #5f5248, current tab accent text #a8461a (never #C2410C); border #e4dbd2; page white; light only.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4 src/modules/organiser/p3/shell` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Final commit subject ends `[worker-done <ticket>]`. Title `feat(organiser): bottom tabs Home, Events, Tickets, You (flag VITE_ENABLE_ORGANISER_LOOK_YOU off)`.
