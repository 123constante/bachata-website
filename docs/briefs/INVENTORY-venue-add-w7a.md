# Inventory: venue-add W7a (mini map, drag pin, 2533 nits)

Line numbers are on the branch tip.

| # | Item | Where |
|---|------|-------|
| 1 | Place lat/lng state (from Photon / link / postcodes.io) | venueAdd.ts Place interface; VenueAddSheet.tsx `fromResult`, `go` |
| 2 | Pin note "Pin placed" | VenueAddSheet.tsx ~129 |
| 3 | No-pin message (addProblem) | venueAdd.ts `addProblem` |
| 4 | Save payload lat/lng | venueAdd.ts `createVenue` args |
| 5 | Draft (sessionStorage `venue-add-draft`) holds place incl. lat/lng | venueAdd.ts saveDraft/loadDraft; VenueAddSheet.tsx draft effect |
| 6 | New: mini map at top of card, only when lat and lng set | VenueAddSheet.tsx ~93, VenueMiniMap.tsx |
| 7 | New: setPin (6 decimals) writes place, so draft + payload follow | venueAdd.ts `setPin` |
| 8 | Nit 1: fact chips disabled while busy | VenueAddSheet.tsx chip button |
| 9 | Nit 2: Floor value "Tile", chip label "Tiles", old draft "Tiles" -> "Tile" | venueAdd.ts FLOORS, floorLabel, cleanFacts |
| 10 | Nit 3: unused id="va-facts" removed | VenueAddSheet.tsx |
| 11 | Nit 4: stale-search test renamed (the two seq guards are redundant, so neither alone can fail it) | venueAdd.test.tsx |
| 12 | Tile URL, attribution, MapDisposer reused | basemapTiles.ts, leaflet-safety.ts |
| 13 | Admin venue editor map | none in this repo (admin repo, out of scope) |

GAP: tile-load failure is not unit-testable in jsdom (map area stays blank by design; Save does not depend on it). Real-device drag not walked in a browser here.

Coverage: 12 of 13 covered (item 13 out of scope).
