# Brief W7e (website): event-flyer fallback photo on the venue page

Repo 123constante/bachata-website. New branch from main: `feat/venue-flyer-fallback`. Public venue page `/venue/...` (`src/pages/VenueEntity.tsx`); look-only change, nothing saved.

Size: 3 files, 160 lines (`src/pages/VenueEntity.tsx`, new `src/pages/__tests__/VenueEntity.flyerFallback.test.tsx`, new `docs/briefs/INVENTORY-venue-add-w7e.md`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ; DESIGN-REGISTRY "VENUE ADD DANCER FACTS": venue photo = organiser upload OR event flyer fallback).

## Step 0: inventory first (the INVENTORY.md step)
Before any code, write `docs/briefs/INVENTORY-venue-add-w7e.md`: every place `photos` is used in the CURRENT `src/pages/VenueEntity.tsx` (hero mosaic, lightbox, JSON-LD `image`, any empty state) with file:line; which of them the fallback feeds (hero + lightbox YES; JSON-LD `image` NO: a flyer is not a venue photo); GAPs. End with a coverage count.

## Build
When `extractPhotos(venue)` is empty, use the `poster_url` of the earliest upcoming event in the already-fetched `events` list (`VenueWhatsOnEvent.poster_url`, earliest `instance_start`, non-empty string). Pass it as a one-item list to `VenueHeroMosaic` and the lightbox. Do NOT add a fetch. Real photos always win. No poster -> today's empty look unchanged. Prod shape: `venues.photo_url` is served as `image_url` by `get_public_venue_by_venues_id`; `extractPhotos` already merges it with `gallery_urls`.

## Tests
`VenueEntity.flyerFallback.test.tsx`, table-driven (extract the choice as a small exported pure helper if simpler): photos present -> photos, poster ignored; no photos + upcoming poster -> poster; no photos + events without poster / no events -> empty; empty-string poster ignored; earliest event wins; JSON-LD `image` stays null when only a poster exists.

## Rules
- PR body from the template with "Verified on real data" (read-only counts: venues with no photo_url and no gallery_urls; of those, how many have an upcoming event with a poster) and honest "Not verified". Run every CI step that applies locally (`npm run lint`, unit tests for touched dirs, typecheck).
- Max 5 files / 400 lines. Do NOT touch the calendar density-exempt files, `supabase/**`, migrations, workflows, or any file not listed above.
