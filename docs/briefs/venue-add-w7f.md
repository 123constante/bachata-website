# Brief W7f (website): venue page flyer-fallback nits (P208)

Repo 123constante/bachata-website. New branch from main: `feat/venue-flyer-nits`. Look-only change on the public venue page (no flag; same as W7e, website#2537 merged).

Size: 4 files, under 200 lines (`src/pages/VenueEntity.tsx`, `src/components/venue/VenueHeroMosaic.tsx`, `src/pages/__tests__/VenueEntity.flyerFallback.test.tsx`, new `docs/briefs/INVENTORY-venue-add-w7f.md`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Review of W7e: `docs/review/review-2537-r1.md` on branch `claude/review-2537-r1`. Read it first; ids below are its findings.

## Step 0: inventory first
Before code, write `docs/briefs/INVENTORY-venue-add-w7f.md`: each finding below mapped to file:line in CURRENT main, the change, and its test; GAPs; coverage count.

## Build
1. **S1 (test)** The JSON-LD test must render the page (or call the real builder used at `VenueEntity.tsx` ~551) and assert `image` is `null` for a venue with no photos but an event with a poster. It must go red if line ~551 used `heroPhotos`. Prove that: temporarily make the swap, see red, revert; say so in the PR body.
2. **N1** The flyer fallback must also consider the event the visitor came from. Today the events query (`VenueEntity.tsx` ~385-403) drops `fromEventId` / `fromOccurrenceId` rows before `pickHeroPhotos` sees them, so a photo-less venue reached from its only event shows an empty hero. Keep the "What's on" list filtering exactly as it is; give `pickHeroPhotos` the unfiltered rows (no extra fetch).
3. **N2** Alt text: when the hero shows the flyer fallback (no real photos), the mosaic cover alt reads `${name} event poster` instead of `${name} cover photo` (`VenueHeroMosaic.tsx` ~129, add an optional prop, default unchanged), and the lightbox alt (`VenueEntity.tsx` ~304) reads `Event poster` instead of `Photo 1`. Real photos: unchanged.

## Tests (`VenueEntity.flyerFallback.test.tsx`)
S1 as above; N1: from-event visit with that event as the only poster still picks it; N2: alt texts for flyer and for real photos. Run N1/N2 tests on unfixed main first and say in the PR body they went red.

## Rules
- PR body from the template with "Verified on real data" (counts only: all 75 prod venues have photos today, so the fallback shows for none) and honest "Not verified". Run every CI step that applies locally (`npm run lint`, unit tests for touched dirs, typecheck).
- HTML entities in JSX, never raw Unicode punctuation.
- Max 5 files / 400 lines. Do NOT touch calendar density-exempt files, `supabase/**`, workflows, or any file not listed above.
