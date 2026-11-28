# Brief W7d (website): add-venue photo fixes (P200)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-photo-fixes`. Add-venue sheet stays behind `VITE_ENABLE_VENUE_ADD` (off).

Size: 4 files, 260 lines (`src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/venuePhotoApi.ts`, `src/modules/organiser/shared/__tests__/venuePhoto.test.tsx`, new `docs/briefs/INVENTORY-venue-add-w7d.md`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Review of W7c (website#2536, merged): doc `docs/review/review-2536-r1.md` on branch `claude/review-2536-r1`. Read it first; item ids below are its ids.

## Step 0: inventory first (the INVENTORY.md step)
Before any code, write `docs/briefs/INVENTORY-venue-add-w7d.md`: every state of the photo row and of the "Venue saved. The photo didn't upload." alert in the CURRENT `VenueAddSheet.tsx` (file:line), each review item S1, S2, N1-N9 mapped to the line it changes and the test it gets, and GAPs. End with a coverage count (items covered / items listed).

## Build (VenueAddSheet.tsx + venuePhotoApi.ts)
1. **S1** Failed "Try again" must show something: keep the thrown `FlyerError` problem and show `FLYER_PROBLEM_COPY[problem]` under the alert; when there is no specific reason show "Still didn&rsquo;t upload. Try again later or skip." (HTML entities in JSX, never raw Unicode punctuation).
2. **S2** No orphan uploads: split `attachPhoto` so the uploaded public URL is kept in state. Retry calls only `setVenuePhoto(id, url)` when a URL exists; upload again only if the upload itself failed.
3. **N3** Call `clearDraft()` when the venue is saved but the photo failed (where `setSavedVenue` is set), so reopening cannot create the venue twice.
4. **N1/N2** Photo picker: use the `sr-only` input + `ref.click()` button pattern from `src/modules/organiser/events/PhotoOrderBody.tsx` (around line 69) so it is keyboard reachable; disabled while `busy` with a real disabled style (no unstyled `is-disabled` class).
5. **N5** `venuePhotoPath` calls `flyerObjectPath(venueId, ext)` from `flyerModel.ts` (keeps its uuid/token checks); keep `VENUE_PHOTO_PATH_RE` and the exported name.
6. **N6** Preview object URL: create in `useEffect` -> state, revoke on change/unmount (not inside `useMemo`).
7. **N4** "Yes, use that one" (nearby match) drops a picked photo: keep the behaviour, add a one-line code comment saying so. No new copy.

## Tests (`venuePhoto.test.tsx`)
- **N7** upload before update via `mock.invocationCallOrder`.
- **N8** fix the two misnamed tests (rename or add the asserts).
- **N9** bad file shows `FLYER_PROBLEM_COPY` text; create fails -> photo preview still shown.
- S1 copy on failed retry; S2 retry after "upload ok, RPC failed" calls upload ONCE in total and `setVenuePhoto` twice; N3 draft cleared on saved-but-photo-failed. Run the S1/S2/N3 tests against unfixed main first and say in the PR body that they went red.

## Rules
- PR body from the template with "Verified on real data" (counts only) and honest "Not verified". Run every CI step that applies locally (`npm run lint`, unit tests for touched dirs, typecheck).
- Max 5 files / 400 lines. Do NOT touch the calendar density-exempt files, `supabase/**`, migrations, workflows, or any file not listed above.
