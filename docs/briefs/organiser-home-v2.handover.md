# Organiser Home v2 handover

Branch `claude/organiser-home-v2`. Flag `VITE_ENABLE_ORGANISER_HOME_V2` (OFF = Home as today; needs organiserTicketing).

## Done
- `featureFlags.ts`: `organiserHomeV2`.
- `r4HomeV2Model.ts`: pure `r4HomeV2Of`, the 5 faces + next-3 list (12 table tests, written first, seen red).
- `R4HomeV2.tsx`: inline-styled render (5 render tests).
- `R4Home.tsx`: switch after all hooks and after the redirect/loading returns; the money and door reads are disabled when the flag is on (flag off = same behaviour).

## GAPs (decisions to check)
- "Next 3 nights" is the next night of each EVENT (P3Row only carries one next date), so a weekly event shows once. Counts read `fetchDoorNight(seriesId, null)` = same read/key (`r4-door`) Home already uses.
- Stripe read pending/failed = treated as sales on (no hero), never blocks the card.
- Waiting list, teach/classes cards, Stripe card, going list, links rows are off this screen under the flag (per brief).
- Share copy for draft / no link: "Publish this night to share it." / "This night has no public link yet." (mine, not from the mockup).

## Verified
vitest r4 folder: 27 files, 406 tests pass. tsc --noEmit: 0 errors. check:mojibake clean.

## Not verified
Browser walk at 390x844 and prod-shaped data (no prod SELECT shape survey run); preview URL; CI jobs; PR not opened (no gh porcelain in this run), so PR body below is for the orchestrator.

## PR body (title: feat(organiser): Home v2 one card, one button, next 3 nights (flag VITE_ENABLE_ORGANISER_HOME_V2 off))
## Verified on real data
- Shapes surveyed: none against prod; model tables cover no nights, sales off (owner / manager), selling, draft, no link, 0 sold, failed read, tonight with and without time, day after with and without next night.
- Checks run: vitest src/modules/organiser/p3/r4 (406 pass), tsc --noEmit, check:mojibake, eslint on touched files.
- NOT verified: prod data shapes, CI jobs, preview.
## Phone QA
- Sizes checked: 390x844 not walked.
- Walked: nothing in a browser.
- Not verified: all visual layout, tap targets on a phone.
