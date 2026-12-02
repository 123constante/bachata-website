Branch: claude/organiser-look-you-b
Size: 5 files, ~330 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: the You hub, Switch page, Add page and Account screens in the new look behind the You switch, OFF (group 6, part B)

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 4, screen 19 "You": headline = the page name, sub "Your public page", ONE big orange button "Share my page", then rows Team (count), Switch page, My details, Help, each with a right chevron. Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `src/modules/organiser/p3/tickets/look.css` (scoped CSS skin: a flag class on the frame, rules under it). Switch `organiserLookYou` comes from part A; if not on main add the identical line to `src/lib/featureFlags.ts` (`organiserLookYou: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_YOU === 'true'`). LOOK ONLY: every row, link, state, route, query and the sign-out / leave-a-page / add-a-page behaviour stays exactly as today. "Share my page" uses the same share or copy-link code the app already has for the public page (grep for the organiser public URL share used on Home); if there is none that works without new logic, the big button is "Open my page" linking to the existing public page URL. Say which in the PR.

## What main lacks
- You hub is a card plus a list of 3-5 rows (`you/YouScreen.tsx`, `you/youRows.ts`, `you/surface.tsx`) with old styling and no big button. -- grep: you-look

## Files
0. Inventory first, commit as `docs/design/organiser-look-you-b-INVENTORY.md`: every row, state, class and inline style that touches colour, size, radius or font in `YouScreen.tsx`, `youRows.ts`, `surface.tsx`, `AddPageScreen.tsx` and the Account screen it routes to (`P3_PATHS.youAccount`, `P3_PATHS.youSwitch`); file:line, what the new look sets; GAPs; coverage count.
1. NEW `src/modules/organiser/p3/you/look.css`: all rules scoped under `.you-look` (page frame class), no `!important`, no #C2410C.
2. EDIT `YouScreen.tsx`: add class `you-look` to the root only when `flags.organiserLookYou`; with the flag on, put the page name as the headline, the sub line, and the one big button above the existing rows. Keep ALL existing rows (Switch page with 2+ pages, Organiser page, Team, Add another page, Account and help, Get paid row, legacy link, join-request badge, no-page card, loading and error cards). Headings colour #1d0a03 set explicitly (global `h2` colour is light; see `docs/briefs/organiser-look-night-h2.md`).
3. EDIT `AddPageScreen.tsx` and `surface.tsx` (only the minimum: the scope class behind the flag; no markup moves) so Switch page, Add page and Account share the skin.
4. NEW `src/modules/organiser/p3/you/__tests__/youLook.test.tsx`: TESTS FIRST. Flag off = markup equal to main. Flag on = same markup plus the class and the big button. Faces: no page, one page, 3 pages with a join-request badge, team count null (loading), onboarding items left, failed load, legacy link shown and hidden, Add page, Account.

## Must hold
Same rows in same order; a control that cannot work stays disabled with its reason; every empty state says what to do; sign-out and leave-a-page commands untouched. Typed input never lost on error.

## Do not touch
supabase/**, workflows, scripts/**, .env*, part A files (`r4/R4Shell.tsx`, `r4/r4Model.ts`), part C files (`r4/R4Team*`, `team/**`), `onboarding/**`, Teacher/DJ dashboards.

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15, colour #1d0a03; sub 16px #5f5248; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; list row min-height 56px with 1px #e4dbd2 dividers and a right chevron; page white; light only; tag ok bg #e2f4ea text #17663f, tag warn bg #fde8dc text #8a3510. Tap targets >= 44px in explicit px (phone html font-size ~13.5px). HTML entities (`&mdash;`, `&rsquo;`) in JSX. Never #C2410C.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/you` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified". Final commit subject ends `[worker-done <ticket>]`. Title `feat(organiser): You hub new look (flag VITE_ENABLE_ORGANISER_LOOK_YOU off)`.
