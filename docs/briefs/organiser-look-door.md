Branch: claude/organiser-look-door
Size: 5 files, ~380 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Door scanner page, guest list and raffle in the new look (group 4, part B) behind the existing switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control as extra rows in the same look" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q (door/tonight screens; source scratchpad `organiser-look-all.html`). Contract: `docs/design/organiser-look-arc.md` (read sections 1, 2, 4, 5). Work on a NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` first. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4CancelSheetV2.tsx`, `R4EventsV2.tsx` (same inline tokens). Part A (Night page) is merged. Part C (edit night, editor v2) is a separate brief. Reuse the switch `organiserLookNight` (already in `src/lib/featureFlags.ts`); do NOT add a new one.

## What main lacks
- `R4GuestList.tsx` (66 lines), `R4Raffle.tsx` (114) and the door page behind `P3_PATHS.eventDoor` (see `R4DoorInvite.tsx`, 144 lines, and `src/modules/organiser/p3/sheets/WhoSheets.tsx`) still render the old #C2410C tile look. `grep -rn organiserLookNight src/modules/organiser/p3/r4/R4GuestList.tsx` finds nothing. -- grep: organiserLookNight

## Files
0. Write the inventory first, commit it as `docs/design/organiser-look-door-INVENTORY.md`, BEFORE building: every field, state, row, button, sheet and message on `R4GuestList.tsx`, `r4GuestListModel.ts`, `R4Raffle.tsx`, `r4RaffleModel.ts`, `R4DoorInvite.tsx`, `r4DoorInviteModel.ts` and the door route target, with file:line, and which the new look keeps, moves or drops. List GAPs (works today, mockup does not draw it). Nothing is dropped; undrawn items become extra rows or small lines. End with the coverage count.
1. NEW `R4GuestListV2.tsx`, `R4RaffleV2.tsx`, `R4DoorInviteV2.tsx` in `src/modules/organiser/p3/r4/`: same props, same data, same commands as the old components (NO new reads, NO model change). All styles INLINE.
2. EDIT the three old files: after all hooks, `if (flags.organiserLookNight) return <...V2 .../>`. Flag OFF = byte-identical behaviour; hook order stable. If the door scanner page lives in another file, wire it the same way and say which in the PR.
3. NEW tests in `src/modules/organiser/p3/r4/__tests__/`: `r4DoorV2.matrix.test.tsx` TESTS FIRST (write, run red, then build). Render each OLD component (not only the V2) with the flag OFF (old DOM, no `data-v2`) and ON (V2 present, data passed through).

## The faces
- Guest list: big number = people checked in out of tickets sold ("12 of 30"), one big button to the door scanner, the list below as bare rows (name, ticket type, checked-in tag as a pill: ok bg #e2f4ea text #17663f, other bg #fde8dc text #8a3510). Every existing control (search, check in, undo, add a guest, extra rows) stays as a row or small button, >=44px.
- Raffle: one job: the next step of the raffle; big button is the current step action; every existing state (not open yet with its disabled reason, open, drawn, winner shown) keeps its text; no new copy that promises something the code does not do.
- Door invite: same link/QR/share controls as today in the new look; same disabled reasons.
- Loading, empty ("what you can do" line), error and past-night states behave as today. Typed input is never lost on an error.

## Must hold
Same reads, same commands, same routes and deep links. Numbers equal what the old screens showed. A control that cannot work is disabled with a reason. Tap targets >= 44px in explicit px (phone html font-size ~13.5px).

## Tokens (exact)
muted text #5f5248; headline 28px/700 line-height 1.15; sub 16px #5f5248; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger button white with red text; accent text on white #a8461a; border #e4dbd2; card radius 20px; page white; light only; HTML entities (`&mdash;`, `&rsquo;`, `&middot;`) in JSX, no raw non-ASCII.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, all `*Model.ts` files, money files, command files, Night page (done), edit night (part C), the tab bar, Teacher/DJ dashboards, `featureFlags.ts`.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npm run check:mojibake`; typecheck: run `npm run typecheck` and report only errors in files you touched (main has 16 known TS2540 errors in createStepsV2.matrix.test.tsx and ticketPickerB1.test.tsx; do not fix them). PR body from template with a "Verified on real data" block and an honest "Not verified". Title `feat(organiser): Door, guest list and raffle new look (flag VITE_ENABLE_ORGANISER_LOOK_NIGHT off)`. Final commit subject ends `[worker-done <ticket>]`.
