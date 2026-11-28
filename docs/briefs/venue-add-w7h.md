# Brief W7h (website): venue add sheet — close-while-saving, pin tap area, missing tests (P224 + P223 + P226 website half)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-close-nits`. The add sheet stays behind `VITE_ENABLE_VENUE_ADD` (default OFF); the venue page parts are already live, this unit only adds tests there.

Size: 5 files, 250 lines (`src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/VenueMiniMap.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`, new `src/modules/organiser/shared/__tests__/venueMiniMap.test.tsx`, `src/pages/__tests__/VenueEntity.flyerFallback.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ).

## Build
1. P224 close while the first save is in flight (`VenueAddSheet.tsx`, `save()` ~line 136, `closeSheet` ~119, `finish` ~117). Today: tap close during "Save venue" -> `onClose()` runs, then the save returns and `finish()` still calls `onPickNew`, so the venue is handed back to an event the organiser walked away from. Fix: a `closed` ref set by `closeSheet` when nothing is saved yet. When a save (or photo attach) finishes after close: do NOT call `onPickNew`/`setSavedVenue`/`setNearby`/`setError`; DO `clearDraft()` and invalidate `venueOptionsQueryKey` when the venue was created (so it shows in "your venues" and reopening cannot create it twice). Unmounted component = no state updates.
2. P226 website half (`VenueMiniMap.tsx` line 10/29): pin is 22 px. Give it a 44 x 44 px tap/drag area (transparent 44 px wrapper, 22 px visual pin centred at the bottom), `iconSize: [44, 44]`, `iconAnchor` so the pin TIP stays on the exact lat/lng. Test in new `venueMiniMap.test.tsx` (mock leaflet like the existing map tests do, or assert on the exported icon options): size 44 x 44, tip anchored on the point.
3. P223 tests only (`VenueEntity.flyerFallback.test.tsx`), no change to `VenueEntity.tsx`:
   - N1: a test that FAILS if `VenueEntity.tsx` ~line 467 passes the filtered list instead of `eventsData?.all` (the only event is the one being visited, so the filtered list is empty but the poster must still show).
   - S1: a test that FAILS if JSON-LD `image` (~line 571) is swapped from `jsonLdImage` to `heroPhotos` (pin today's behaviour: JSON-LD `image` equals the `jsonLdImage` that `buildVenueImageModel` returns, using a fixture where `jsonLdImage` and `heroPhotos` differ).
   - lightbox alt: with the flyer fallback, the lightbox image alt is "Event poster"; with real photos it is "Photo 1".
   Prove each test red by a temporary local revert, then restore; say so in the PR body.
4. P224 tests (`venueAdd.test.tsx`): close during a pending save, then resolve it ok -> `onPickNew` never called, `onClose` called once, venue list query invalidated, draft cleared; same with a pending `nearby` result -> no state error; run against unfixed code first (must fail).

## Rules
- PR body from the template with "Verified on real data" (prod venue shapes) and honest "Not verified". Run locally every CI step that applies (`npm run test:unit`, `npm run lint`, typecheck, build).
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation. Explicit px for tap targets (phone html font-size is ~13.5px).
