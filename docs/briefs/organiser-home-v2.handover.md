# Organiser Home v2 handover

Branch `claude/organiser-home-v2`. Flag `VITE_ENABLE_ORGANISER_HOME_V2` (OFF = Home as today; needs organiserTicketing).

## Done
- `featureFlags.ts`: `organiserHomeV2`.
- `r4HomeV2Model.ts`: pure `r4HomeV2Of`, the 5 faces + next-3 list (12 table tests, written first, seen red).
- `R4HomeV2.tsx`: inline-styled render (5 render tests).
- `R4Home.tsx`: switch after all hooks and after the redirect/loading returns; the money and door reads are disabled when the flag is on (flag off = same behaviour).

## GAPs (decisions to check)
- FIX round 1: "Next 3 nights" now = next 3 dated nights across all events from `useP3Home` series.next_dates (cancelled, past and draft series dropped), each counted by `fetchDoorNight(seriesId, occurrence_id)`; failed read = no count. Read error with no rows renders only the error card + Try again. Stripe pending = same-size skeleton. Tonight + draft: door scanner disabled ("Publish this night first."). Model strings use \u escapes.
- Stripe read pending/failed = treated as sales on (no hero), never blocks the card.
- Waiting list, teach/classes cards, Stripe card, going list, links rows are off this screen under the flag (per brief).
- Share copy for draft / no link: "Publish this night to share it." / "This night has no public link yet." (mine, not from the mockup).

## Verified
vitest r4 folder: 27 files, 416 tests pass (new tests seen red first: 6 failing before the fix). tsc run on HEAD: 0 errors in branch files. check:mojibake clean. eslint clean on touched files.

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

## Fix round 2 (full weekday and month names)
Done: `r4HomeV2Model.ts` no longer hand-builds short dates; card kicker and list rows use the shared `shortDate(date, today)` from `home/homeView` ("Friday 4 December"). Model test expectations updated (seen red first: 2 failing, then green).
Verified: `npx vitest run src/modules/organiser`: 470 files, 15541 tests pass, 4 skipped (includes `consistency.matrix.test.tsx` G1). tsc run on HEAD before this commit: 0 errors in r4HomeV2 files. `npm run check:mojibake` clean.
Not verified: browser walk at 390x844, prod shapes, CI jobs, preview. Long date strings in the narrow list rows were not checked on a phone.
