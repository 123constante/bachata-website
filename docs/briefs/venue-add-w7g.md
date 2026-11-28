# Brief W7g (website): add-venue photo sheet nits (P210)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-sheet-nits`. Add-venue sheet stays behind `VITE_ENABLE_VENUE_ADD` (off).

Size: 3 files, under 150 lines (`src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/shared/__tests__/venuePhoto.test.tsx`, new `docs/briefs/INVENTORY-venue-add-w7g.md`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Review of W7d: `docs/review/review-2538-r1.md` on branch `claude/review-2538-r1`. Read it first; ids below are its nits.

## Step 0: inventory first
Before code, write `docs/briefs/INVENTORY-venue-add-w7g.md`: every state of the "Venue saved. The photo didn't upload." alert and every way the sheet can close, in CURRENT main (file:line), each nit mapped to its change and test; GAPs; coverage count.

## Build (`VenueAddSheet.tsx`)
1. **N1** In `save()`, when the venue is created but `attachPhoto` returns a reason, show that reason at once (same `retryProblem` line used after "Try again"), so a 403 / bad-file reason is not hidden until the first retry.
2. **N2** Once the venue is saved (`savedVenue` set), closing the sheet any way (sheet close button, backdrop, Escape) must behave like "Skip photo": call `finish(savedVenue)` so the new venue is passed back to the event via `onPickNew`. Exactly once; no second create.

## Tests (`venuePhoto.test.tsx`)
N1: first upload fails with a FlyerError -> its `FLYER_PROBLEM_COPY` text shows before any retry. N2: saved-but-photo-failed, then close the sheet -> `onPickNew` called once with the saved venue, create called once. Run both on unfixed main first and say in the PR body they went red.

## Rules
- PR body from the template with "Verified on real data" (counts only) and honest "Not verified". Run every CI step that applies locally (`npm run lint`, unit tests for touched dirs, typecheck).
- HTML entities in JSX, never raw Unicode punctuation. Tap targets in explicit px.
- Max 5 files / 400 lines. Do NOT touch calendar density-exempt files, `supabase/**`, workflows, or any file not listed above.
