# Organiser one look, job 1 of 3: handover

Branch `feat/organiser-look`. Brief: `prototype/venue-find/BRIEF-job1.md`. No PR: the brief says "Do not open a PR", and
the worker prompt allows plain git only.

## Done
- Shared styles: `p3/theme/oneLook.css` (onelook, pills, look), `p3/theme/week.css`, and `p3/theme/index.ts`, which holds
  the load order (week.css last). `P3Routes`, `R4Shell`, `DoorScreen` and `WeekShell` import `../theme`, not the css files.
  No `!important`: orange inline buttons, the Outfit font and the night rows were changed where they are written
  (`R4*V2`, `DoorLookV2`, `GetPaidV2`). Always light, also with the phone on dark.
- All 29 `words.ts` entries for real files. `r4NightModel` compared against the old words; it now shares `NEEDS_VENUE`.
- All 18 drawn screens in `## Files`, plus the frame they need: `p3/v2/WeekShell.tsx` (not in the brief's list).
- Mockup-only values replaced: festival days come from the public event read (`r4/useFestivalDays.ts`), "Ask the team" opens
  WhatsApp as on main, Headliners shows only with its switch on.
- Not drawn, added: a course's Repeats row gives the reason (its pattern cannot be changed, as on main); a second new venue is
  refused in words while the last one is saving (P239).

## Changed on purpose by the drawing (tests updated to match)
- Course and festival events open the event screen, not the old night screen. A festival's own series keeps the old one.
- New event venue: the list, "Not listed? Add it" and "Open Help" are gone; the "Find it by" search and "Skip for now" stay.
- Name and details: no "More details" heading. Add date: venue and price are one line, the four sheets are chips.
- Add date: an extra with no name, time or people is not drawn in the timeline (it is still sent unchanged).

## Left for jobs 2 and 3
- `week.css` rules for the organiser page and Account (`wk-page`, `wk-acct`) lost their `!important`. The inline styles they
  fought sit in the shared edit-in-place layer: move those to variables or classes when the screens are ported.
- `R4FestivalTop` / `R4Night` are now reached only by a festival's own series (and with the editor switch off).

## Next steps
1. Run what is listed under "Not verified" in the final report.
2. To see the real screens with made-up data: copy `prototype/venue-find/vite.config.ts`, drop the ported files from `SWAPS`,
   point `WeekShell`, `EditorV2` and the css to `src/`, and build with every `VITE_ENABLE_*` switch set to `true`.

## Checks (2026-12-25)
- tsc run on the final commit (`tsconfig.app.json`; the root `tsconfig.json` has no files, so `-p .` checks nothing): 0 errors under `src/`.
- Unit tests: 43,684 pass, 17 fail. All 17 are in `tests/` files that need the live database key or a machine without
  TypeScript installed (`eventViewCompat`, `latestEvents`, `occurrenceProgram`, `publicEventPageLineup`, `integrityCouldNotRun`).
- knip, dancer-area isolation, mojibake, `p3Theme.contrast`, app build: pass.
- Lint: 8 links red, the same 8 are red on `main`, no new finding from this branch.
- `check:lazy-route-css` is red here on `main` too (this sandbox lacks the production switches). Its list now has `week`
  instead of `DoorScreen` and `door`. It runs in the Vercel build, so READ THE FIRST PREVIEW BUILD LOG: with the production switches
  it may name another css file to add or remove.
- Real screens walked with made-up data against the approved pictures at 390x844, and at 320 wide with the phone set to dark:
  21 cases, nothing spills sideways, always light.

## Not verified
- A signed-in walk on a preview with a real account, and any real save.
- The production switch values: with `VITE_ENABLE_ORGANISER_MATCH_CREATE` on, New event opens `NewNightPage`, which was not
  drawn, instead of the drawn step-by-step screens.
- Festival title with a real last day on screen (unit code only; the made-up event has no public page).
