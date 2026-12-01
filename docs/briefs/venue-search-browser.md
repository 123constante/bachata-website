# Brief: venue name search runs in the browser (P278), flag off

Size: 4 files, about 120 lines.
Repo 123constante/bachata-website. Worker branch `claude/venue-search-browser`. One PR into main. Model sonnet.
Owner picked 2026-12-01 (click, after /critique "keep"): "Phone does search", PRO version. The screen does NOT change; only where the search runs.

Read this brief with git, never `gh api`: `git fetch origin brief/venue-search-browser && git show FETCH_HEAD:docs/briefs/venue-search-browser.md`.

## The bug (live)
`src/modules/organiser/shared/venueAdd.ts` `lookupSearch` (about line 72) calls the edge function `venue-lookup` mode `search`. That edge function gets HTTP 403 from Photon (Supabase edge IPs blocked), so every name search in the add-venue sheet shows "The map search is not answering. Use postcode instead." Photon called from a browser returns 200 with `Access-Control-Allow-Origin: *` (checked 2026-12-01).

## Fix
1. New flag in `src/lib/featureFlags.ts`: `venueSearchBrowser: import.meta.env.VITE_ENABLE_VENUE_SEARCH_BROWSER === 'true'`. Read it at call time the same way the venue-add flag does (see `VENUE_ADD_ENABLED()` in `src/lib/formatVenueAddress.ts`) so tests can flip it.
2. `lookupSearch(q)`: flag OFF = exactly today's code. Flag ON = `fetch('https://photon.komoot.io/api/?' + URLSearchParams({ q, limit: '5', lang: 'en', lat: '51.5074', lon: '-0.1278' }))`, with a 6 s `AbortController` timeout. Port the edge `search()` line for line from `123constante/bachata-admin` `supabase/functions/_shared/venueLookup.ts` (about lines 237-258 and 265-285; `git fetch` that repo read-only or copy from this brief):
   - map each feature: name, street, housenumber, postcode, city from `properties`; `lat = geometry.coordinates[1]`, `lng = geometry.coordinates[0]`; drop features whose lat/lng are not numbers;
   - `osm` = `osmRef(properties.osm_type, properties.osm_id)`: `${type}${id}` only if it matches `/^[NWR][0-9]{1,15}$/`, else omitted. This MUST be kept: details mode sends it back (`venueAdd.ts` about line 106) and it fills website/phone;
   - stable sort UK first (`countrycode === 'GB'`), Photon order kept otherwise;
   - then the SAME mapping into `MapResult` that `lookupSearch` does today (street = housenumber + street).
   - Non-200, network error, abort/timeout, bad JSON = `{ ok: false, value: [], reason: 'lookup_unavailable' }` (same copy as now). Empty features = `{ ok: true, value: [] }`.
3. `app/csp.ts` connect-src (about line 41): add `https://photon.komoot.io`. Without it the browser silently blocks the call. Both the header and `forMeta` forms come from this file.
4. `VenueAddSheet.tsx`: no change expected (debounce 400 ms and `seq` stale guard stay).

## Tests
- `src/modules/organiser/shared/__tests__/` (new or existing venueAdd test): table-driven with real Photon fixtures (below): mapping, `osm` kept ("W123" ok, bad type dropped), UK-first sort (Bogota/Brussels last), non-200, fetch throws, timeout (fake timers), empty features, flag OFF still calls `supabase.functions.invoke`.
- CSP test: reuse the `directive`/`permits` helpers style of `tests/homeMapTileCsp.test.ts` (about lines 95-108): connect-src permits `https://photon.komoot.io` in both header and `forMeta` forms.
- Run the new flag-ON tests against main first and note they go red.

Real Photon results 2026-12-01 (London bias, limit 5), use as fixtures:
- "Drayton Court": Drayton Court, Drayton Gardens, London SW10 9QX (GB, building); Drayton Court, Lavender Park Road, Woking KT14 6NB (GB); **The Drayton Court, 2 The Avenue, London W13 8PH (GB, amenity/pub)**; The Drayton Court Hotel, 2 The Avenue, London W13 8PH; Donovan Court, 107 Drayton Gardens, London SW10 9QX.
- "Bar Salsa": Bar Salsa, London WC2R 2PH (GB); Bar Salsa, 3 Cowgatehead, Edinburgh EH1 1JY (GB); Bar Salsa, 60 Carrera 107, Bogota 111141 (CO); Jo's Salsa Bar, 1 Red Lion Street, Boston PE21 6NY (GB); Cartagena Salsa Bar, Brussels 1000 (BE).

## Done means
- `npx vitest run src/modules/organiser/shared tests/homeMapTileCsp.test.ts` (plus your new test files) green; `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake`; `npm run lint` chain links that touch these files.
- Walk 390x844 on the dev server with `VITE_ENABLE_VENUE_ADD=true VITE_ENABLE_VENUE_ADD_TOP=true VITE_ENABLE_VENUE_SEARCH_BROWSER=true`: type "Drayton Court" in the add-venue sheet, Map results list shows The Drayton Court W13 8PH; tap it, card shows name, City London, Postcode W13 8PH. No CSP error in console. If the sandbox cannot reach photon.komoot.io, mock the route in Playwright with the fixture and say so in Not verified.
- PR body from the template with "Verified on real data" (the fixtures above) and Not verified. Flag stays OFF.
- Handover `docs/briefs/venue-search-browser.handover.md` on the branch: head sha, tests, red-before, Not verified.
- No migration. Push early.
