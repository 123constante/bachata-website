# Brief W7j (website): venue add: save/upload time limit + "Saving your last venue" test (P239)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-save-timeout`. Everything stays behind `VITE_ENABLE_VENUE_ADD` (default OFF).

Size: 4 files, 200 lines (`src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`, new `src/modules/organiser/p3/new/__tests__/venueSheetSaving.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Source: review nits of website#2542 (open problem P239). Last small unit before the switch goes on.

## Build
1. Time limit (`venueAdd.ts`): add exported `withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T>` that rejects with an `Error('timeout')` after `ms` and clears its timer when `p` settles. Export `SAVE_TIMEOUT_MS = 20000` and `PHOTO_TIMEOUT_MS = 45000`.
2. `createVenue` (`venueAdd.ts` ~line 160): wrap the RPC call in `withTimeout(..., SAVE_TIMEOUT_MS)`. A timeout goes down the existing catch and returns `{ kind: 'error', message }` with message `Saving is taking too long. Check your signal and tap Save again.` (typed input stays: the draft is not cleared on error). A second Save after a timeout is safe: the server's nearby check answers `nearby` for the same pin, so no duplicate venue.
3. Photo (`VenueAddSheet.tsx` `attachPhoto` ~line 124): wrap `uploadVenuePhoto` and `setVenuePhoto` each in `withTimeout(..., PHOTO_TIMEOUT_MS)`; a timeout counts as `STILL_FAILED` (existing retry card). No new UI.
4. Result: `setVenueSaveInFlight(false)` in the existing `finally` (~line 164) now always runs within 20 s + 2 x 45 s, so "Not listed? Add it" can never stay disabled until reload. Do not move the flag handling.
5. Tests (fake timers):
   a. `venueAdd.test.tsx`: RPC never resolves -> after 20 s Save shows the too-long message, the typed name is still in the field, `venueSaveInFlight()` is false.
   b. `venueAdd.test.tsx`: create ok + upload never resolves -> after 45 s the photo retry card shows, flag false.
   c. `venueAdd.test.tsx`: sheet closed mid-save + RPC hangs -> after 20 s the flag is false, no state-update warning, no `onPickNew`.
   d. New `venueSheetSaving.test.tsx` (P239 sheets.tsx:30): render `VenueSheet` with the flag on and a no-match term; `setVenueSaveInFlight(true)` -> button `p3-new-venue-add` is disabled and reads `Saving your last venue…`; set false -> enabled, reads `Not listed? Add it`, click opens the add sheet. Mock `useVenueOptions` like the existing p3/new tests do.
   Run a, b, c against the unfixed code first (must fail) and say so in the PR body.

## Rules
- PR body from the template with "Verified on real data" and honest "Not verified" (no real slow network tried). Run locally every CI step that applies (`npm run test:unit`, `npm run lint`, typecheck, build).
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation (JS string escapes like `…` are fine). Explicit px for tap targets.
