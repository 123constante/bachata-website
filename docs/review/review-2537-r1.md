# Review PR #2537 (feat/venue-flyer-fallback), round 1

Head: d3562a03778fa5f8ec9849da9421c7be6f16d54e (confirmed via git fetch)
Brief: brief/venue-add-w7e docs/briefs/venue-add-w7e.md

## Verdict: PASS WITH NITS

## What was checked
- Brief match: real photos win; else poster of earliest event in the already-fetched `events`; no new fetch; hero + lightbox + stepLightbox fed; JSON-LD `image` keeps real photos (VenueEntity.tsx:551). 3 files, within limits. Inventory doc present.
- Gating: the brief calls this a look-only change and asks for no flag. Not gated. That matches the brief, not the METHOD "behind a switch" step; owner/planner call, not a code defect.
- Cancelled/past flyers: `calendar_events_dto` (prod source read) keeps only `eo.lifecycle_status='scheduled'` on live series, window `(start,end) OVERLAPS (now, now+60d)`, `ORDER BY wall_start`. Cancelled and past are excluded; an in-progress night can be chosen (fine).
- Null handling: null/blank/whitespace poster skipped; null `instance_start` sorts first (harmless); `events` undefined during SSR/first render -> empty look, flyer pops in after mount; no hydration mismatch (server and first client render identical).
- One-item list: mosaic slots 2/3 clamp `onPhoto` to 0; lightbox hides arrows at length 1. OK.
- Prod shapes (counts only): 75 venues, every one has exactly 1 `photo_url` (all http, distinct); gallery 0/1/2/3 = 3/4/62/6. Venues with no photo: 0. Live series with no poster: 0 of 79. So the fallback fires for no current venue; it only matters for new venues from the add-venue flow.
- Entities: no raw Unicode punctuation added in JSX.
- Tests: not run locally (pc-heavy-gate blocks vitest on this PC). PR CI unit jobs are green. The helper import would fail on main, so the table cases do exercise the change.

## Findings

1. src/pages/__tests__/VenueEntity.flyerFallback.test.tsx:23-28, should-fix (low). The "JSON-LD image stays null" case guards nothing. It builds `image` from a local `photos` array and never touches the page wiring. Failure scenario: someone changes VenueEntity.tsx:551 to `image: heroPhotos`, a flyer goes into Google structured data as the venue image, and this test stays green. Fix: export a tiny `venueJsonLdImage(photos)` helper used at :551 and test that, or render the page and check the ld+json.

2. src/pages/VenueEntity.tsx:397-401 with :447, nit. `events` drops the event the visitor came from (`fromEventId`/`fromOccurrenceId`). Failure scenario: a venue with no photos and a single upcoming event, reached from that event's page, shows the empty hero. Reached from /venues, it shows the flyer. The same venue looks different depending on the entry route.

3. src/components/venue/VenueHeroMosaic.tsx:129 and VenueEntity.tsx lightbox `alt="Photo 1"`, nit. When the flyer is the fallback, screen readers announce "<Venue> cover photo" for an event poster. Failure scenario: a blind user is told the image shows the venue when it is a flyer for an event. Fix: pass an `isFallback` flag, or a label such as "Flyer for <event name>".
