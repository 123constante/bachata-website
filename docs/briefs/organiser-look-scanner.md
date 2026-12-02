Branch: claude/organiser-look-scanner
Size: 5 files, ~390 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Door scanner page in the new look (group 4, part B2) behind the existing switch organiserLookNight, OFF

Owner: "exact build as the mockup", "keep every working control as extra rows" (2026-12-01). Mockup screen 11 (https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q; source scratchpad `organiser-look-all.html`): "Point at a ticket" camera hero, big number "came in", sub "N still to come", quiet "Find by name". Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md`. Finished examples: `R4NightV2.tsx`, `R4GuestListV2.tsx` in `src/modules/organiser/p3/r4/`. NEVER run `gh api`. New branch from `main`. Parts A (Night page, #2699 merged) and B (door invite, guest list, raffle, #2700) are done; this is only `src/modules/organiser/p3/door/DoorScreen.tsx` (699 lines; `DoorScreen({r4})` already has an r4 look through `r4door.css`).

## What main lacks
- `DoorScreen.tsx` ignores `flags.organiserLookNight` (flag exists on main from #2699). Scan tab, result card, list tab, offline/paused banners, code box, undo bar still render the r4 look (#C2410C). -- grep: organiserLookNight in door/

## Files
0. Inventory first, commit `docs/design/organiser-look-scanner-INVENTORY.md` BEFORE building: every state, control, message, testid in `DoorScreen.tsx` (scan tab: camera ask/denied/ready/dead, camera help, checking, result cards by kind, recheck, code box + why-line, counter; list tab: loading, error, no night, empty-sold, offline banner, paused banner, search, rows + check-in, truncated, no match, how-to line; undo bar; toast; signed-out; not-allowed; seat-only) with line numbers and keep/move/drop. GAPs = works today, mockup does not draw it. Nothing dropped. Coverage count at the end.
1. NEW `src/modules/organiser/p3/door/DoorLookV2.tsx` (max ~250 lines): presentational pieces for the new look (ScanFaceV2, ResultCardV2, ListFaceV2), same props as the current `ScanTab`/`ResultCard`/`ListTab`. All styles INLINE, tokens below. No state of its own beyond what the old one has.
2. EDIT `src/modules/organiser/p3/door/DoorScreen.tsx`: in `ScanTab`, `ResultCard`, `ListTab` (and header) add `if (flags.organiserLookNight) return <...V2 same props/>` AFTER all hooks of that component. Flag OFF = byte-identical behaviour; same camera, same check-in command, same undo, same recheck, same routes.
3. NEW `src/modules/organiser/p3/door/__tests__/doorLookV2.matrix.test.tsx`: TESTS FIRST (write, run red, then build). Table: every state above x flag on/off; plus check-in tap sends the same command once, undo works, offline banner shows, camera denied still offers type-the-code, search finds a name, truncated line, zero sold.
4. EDIT `docs/design/organiser-look-scanner-INVENTORY.md` coverage count at the end.

## Look rules (this page)
ONE big number: "came in" (72px). ONE big action: the camera/scan area is the hero; quiet buttons below (Find by name = switch to list tab). Result card after a scan: big headline (Let in / Already in / Not valid ...) with the SAME words the old card uses, who, detail, and the same next-action buttons. Colour is never the only signal (words stay). Tokens: muted #5f5248; headline 28px/700/1.15; sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white, 1px #e4dbd2; danger white with red text; accent text on white #a8461a; card radius 20px, border #e4dbd2; page white; light only; HTML entities in JSX; tap targets >= 44px in explicit px. Rows min-height 56px.

## Must hold
Same reads, commands, routes. Scanning speed untouched (no extra renders or awaits in the scan path). Seat-only (door seat) mode and signed-out mode still work. Every empty/error state says what the person can do. A control that cannot work is disabled with a reason. Typed code is never lost on any error.

## Do not touch
supabase/**, workflows, scripts/**, r4.css, door.css/r4door.css (read only), camera.ts, data.ts, model.ts, refundData.ts, the r4 Night/GuestList/Raffle files, tab bar (group 6).

## Done when
Tests seen red then green: `npx vitest run src/modules/organiser/p3/door src/modules/organiser/p3/r4` (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with "Verified on real data" and honest "Not verified". Title `feat(organiser): Door scanner new look (flag VITE_ENABLE_ORGANISER_LOOK_NIGHT off)`. Final commit subject ends `[worker-done <ticket>]`.
