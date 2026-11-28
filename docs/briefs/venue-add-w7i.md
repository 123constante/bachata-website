# Brief W7i (website): venue add sheet: walk nits before the switch goes on (P230 + P233 + P236 + P235 website half)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-walk-nits`. Everything stays behind `VITE_ENABLE_VENUE_ADD` (default OFF).

Size: 5 files, 300 lines (`src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/p3/new/sheets.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`, `src/modules/organiser/shared/__tests__/venueMiniMap.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Owner click 2026-11-28: station/parking are filled AFTER save by a background job (admin unit W2d); all three fix units run at once.

Found in the whole-journey walk with a real save (390x844, 2026-11-28, walks va10/va11) and in review doc docs/review/2541-r1.md (branch claude/review-2541-r1).

## Build
1. P236 (`VenueAddSheet.tsx` ~line 196): the hint under **Name** says "Type this: postcodes don&rsquo;t include streets". That is the street hint. Under Name show `Type the venue name` instead (same `p3-note`, same condition). Street hint (~199) unchanged. Test: after a postcode lookup with empty name, the Name hint is "Type the venue name" and "postcodes don't include streets" appears exactly once.
2. P233 (`sheets.tsx` ~lines 29/68/75): text typed in the WHERE search box (`term`, `p3-new-venue-search`) is not carried into the add sheet; `venue-add-box` starts empty. Add optional prop `initialQuery?: string` to `VenueAddSheet`; `sheets.tsx` passes `term.trim()`. The box starts with it ONLY when no saved draft is restored (a restored draft wins). Test both cases.
3. P235 website half (`venueAdd.ts` ~lines 96-117 `Details`; `VenueAddSheet.tsx` ~206-207): the public map service is slow (8-33 s) so details often comes back empty and the card wrongly says "None found nearby" (walk at N1 9AG; King&rsquo;s Cross is ~500 m away). Admin unit W2d makes the server answer `details.degraded: true` when the map service did not answer, and fills station/parking after save. Here: parse `degraded` (boolean, default false) into `Details`; a null/failed details answer also counts as degraded. When degraded and no station, the row reads `Nearest station: We&rsquo;ll add this after you save`; same for parking. "None found nearby" only when the answer was NOT degraded and had nothing. Update the existing "details ok:false / network" test (~line 430) to the new wording; add a degraded:true test and a not-degraded empty test.
4. P230 (from docs/review/2541-r1.md):
   a. Close during save silently drops the chosen photo: after close, when the create succeeds and a photo was chosen, still attach the photo (same call the open sheet uses), no UI, errors swallowed, no state updates after close/unmount.
   b. Reopen during that save could send a second create: while a save started by a closed sheet is in flight, the "Not listed? Add it" button in `sheets.tsx` is disabled and reads `Saving your last venue&hellip;`. Use a small exported module-level in-flight flag + subscribe helper in `venueAdd.ts` (no new file); reset it in `finally`.
   c. `venueMiniMap.test.tsx` third test builds its own icon: assert on the icon the component really passes to leaflet (spy on the mocked `L.marker` options), not a locally built one.
   d. Close tests in `venueAdd.test.tsx` never unmount: add one that unmounts mid-save and proves no state-update warning and no `onPickNew`.
   Run each new test against the unfixed code first (must fail) and say so in the PR body.

## Rules
- PR body from the template with "Verified on real data" (prod venue shapes; the walk above) and honest "Not verified" (degraded flag needs admin W2d deployed). Run locally every CI step that applies (`npm run test:unit`, `npm run lint`, typecheck, build).
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation. Explicit px for tap targets (phone html font-size is ~13.5px).
