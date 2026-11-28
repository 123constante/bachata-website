# INVENTORY W7f (venue flyer nits, P208)

Line numbers are current main plus this change.

| Finding | Where | Change | Test |
|---|---|---|---|
| S1 | `VenueEntity.tsx` `buildVenueImageModel` (JSON-LD `image: jsonLdImage`) | One helper feeds hero and JSON-LD; JSON-LD keeps real photos only | `JSON-LD image stays null...` (red when helper uses `heroPhotos`) |
| N1 | `VenueEntity.tsx` events query (~385-403) | Query returns `{ all, list }`; list keeps the from-event filter and slice(0,12); hero gets `all` | `N1: from-event visit...` |
| N2 | `VenueHeroMosaic.tsx` cover alt; `VenueEntity.tsx` lightbox alt | `isFlyerFallback` prop (default false); alt `${name} event poster` / `Event poster` | `N2: flag...`, `N2: mosaic cover alt` |

GAPs: no full-page render test (page needs router/query/supabase); S1 goes through the exported helper the page uses. The lightbox alt is not asserted by a test (inline component, not exported).
Coverage: 3 findings, 3 mapped, 4 new tests.

Handover: done = S1, N1, N2 + tests (PR #2539). Left = phone walk at 390x844, full lint chain. tsc run on 5807dd6: 0 errors in branch files.
