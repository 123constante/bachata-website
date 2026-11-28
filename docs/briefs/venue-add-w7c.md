# Brief W7c (website): venue photo on the add-venue check card + P199

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-photo`. Feature behind `VITE_ENABLE_VENUE_ADD` (off).

Size: 5 files, 380 lines (new `src/modules/organiser/shared/venuePhotoApi.ts`, `VenueAddSheet.tsx`, `venueAdd.ts`, `__tests__/venueAdd.test.tsx` or a new `__tests__/venuePhoto.test.tsx`, `docs/briefs/INVENTORY-venue-add-w7b.md`).

Design: owner-picked mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ (DESIGN-REGISTRY rows VENUE ADD DANCER FACTS / VENUE ADD PRO: "photo = organiser upload or event flyer fallback (no free photo source)"). Match the mockup's photo row; if it has none, one optional row "Photo (optional)" with an "Add a photo" button and a small preview, same density as the website/phone rows.

## Build
1. **Optional photo pick on the check card.** File input `accept` = the flyer mime list. Re-encode with the EXISTING flyer pipeline (`src/modules/organiser/shared/flyerModel.ts` + its encoder; import, do not copy). Show the preview and a "Remove" tap. Disabled while `busy`. Problems use `FLYER_PROBLEM_COPY` wording.
2. **Upload after save.** In `venuePhotoApi.ts`, `uploadVenuePhoto(venueId, encoded)`: path `<venueId>/<32 random hex>.<ext>` in bucket `venues`, `upsert:false`, `cacheControl '31536000'`, reuse `flyerUploadProblem` for error mapping; return the public URL. Then call `organiser_update_venue_facts_v1` with `{ photo_url: [url] }` (untyped rpc, like `createVenue`). Order in `save()`: `createVenue` first; only on ok with a venue id, upload + update.
3. **Failure never loses work.** If create succeeds and the photo upload or update fails: the venue stays saved and picked; show "Venue saved. The photo didn't upload." with "Try again" (keeps the encoded file in state) and "Skip photo". Never re-create the venue on retry. If create fails, keep the photo in state with everything else (draft may skip the blob; say so in a code comment).
4. **Storage policy dependency.** The insert policy for organisers lands in admin W8 (`brief/venue-add-w8`, policy `venues_insert_own_venue_photo`, path rule above). Until it is applied, upload returns 403 -> the failure state in item 3 (test that path).
5. **P199 (fold in).** `VenueAddSheet.tsx:46`: remove the synchronous `setLoadingDetails(true); setDetails(null)` at the top of the details effect; derive "loading" from a key (e.g. the pin+postcode the last answer was for vs the current one) so eslint on touched files is back to main's level (main 9 errors / 2 warnings on these files; must not grow). INVENTORY-venue-add-w7b.md: add the website/phone dancer-page readers with file:line (`src/pages/VenueEntity.tsx` ~503, 534, 691-693, 738; verify).

## Tests (run against the unfixed main first for the P199 one and record)
- upload path shape matches the W8 regex `^[uuid]/[0-9a-f]{32}\.(jpg|png|webp)$`; upsert false.
- save with photo: create -> upload -> update called in order with the created id; without photo: no upload, no update call.
- upload 403 -> "Venue saved. The photo didn't upload." + Try again retries upload only (createVenue called once).
- update error after upload -> same failure state; retry calls update again.
- busy disables pick/remove.

## Out of scope
Flyer fallback display on the dancer venue page (W7d later), any admin change, any change to VenueEntity.

## Done
JSX copy uses HTML entities only inside JSX text, never inside JS strings (use `’` style escapes in strings). Run `npx vitest run src/modules/organiser/shared`, `npx tsc --noEmit -p .` (0 errors in touched files), `npx eslint` on touched files (no growth vs main). PR body from the template: head SHA, Verified / Not verified (honest), test count from the actual run.
