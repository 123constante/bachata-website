# Build: city map redesign, /city/:citySlug/map (owner "Build this" 2026-12-25)
Brief-version: 2

Size: 14 files, 1400 lines (about half is deleting the old page code)

Start: `git fetch origin`, create `claude/city-map-build` from `origin/draw/city-map`, merge `origin/main`. Push to `claude/city-map-build`. Do not open a PR.

The drawing on that branch IS the approved screen. Do not redraw or restyle it. `CityMapScreen.tsx`, `CityDayMap.tsx` and `cityDayMap.css` move as they are; small additions only (a needed state or a11y fix). Replace made-up data with real data.

## What main lacks
- changes: pure day/pin model for the city map -- grep: cityMapDays
- changes: the new day-picker screen on real data -- grep: CityMapScreen

## Files
- src/pages/CityMap.tsx (real data via `useMapEvents`; remove the drawing comment and the `london-gb`/`budapest-hu` hardcoding)
- src/modules/home-map/cityMapDays.ts (new pure model, plus its test; delete cityMapDrawData.json)
- src/lib/seo/ and app/cityCanonical.ts plus its test (change BOTH SEO descriptions, buildSeoForRoute.ts and cityCanonical.ts)
- Dead code of the old page: cityMapModel.ts, venueNights.ts, cityMap.css, venue mode. Delete only what `git grep` proves has no other importer. HomeMapCard and EventMap stay untouched. `npx knip` must pass.
- e2e specs that cover this route

## Do
1. TEST FIRST: one pure function (rows, today, now, city) returning 10 days, pins, card contents, opening day, next later date. Cases: after-midnight party, split class/party times, cancelled, no coords, foreign-city festival (must not appear or move the map), finished event today, several events at one venue, no events, only events after day 10, no end time.
2. Run `isOnCityMap` first and filter by day BEFORE grouping. Reuse groupPinsByLocation, useMapEvents, basemapTiles, vectorBasemap, MapLocateButton. Row type is `MapEvent` in mapTypes.ts (`is_cancelled`, `instance_date`, wall-clock `start_time`: never timezone-convert). "Today" and "now" are in the city's time zone, with the same day-rollover rule the old page used.
3. City centre comes from that city's own rows (cityCentre.ts knows only London and Bristol).
4. Flyer via optimizedImageUrl; a broken flyer hides its box. "See event" and the flyer go to `/event/:id?occurrenceId=`.
5. Loading and error use the standard app states; on error keep the picked day and offer Try again. Offline with no data: "No signal" + Try again.
6. Keep SSR safe (Leaflet lazy). Keep analytics events the old page sent where the control still exists.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same public page as signed in.
- No signal: "No signal" + Try again; failed tiles never block the card or day buttons.
- Reload or Back: ?day= and ?venue= restore day and pin, with replace; a bad or past day falls back to the opening day; unknown old params are ignored.
- Second save: n/a because the page saves nothing.
- Account type: n/a because organiser, dancer and admin all see the same public page.
- Off or not loaded: no switch; while loading, the hero shows and the day buttons never show a false "nothing listed".

## Ship checks
Unit tests, lint, typecheck, build, e2e smoke, knip. Fix what fails. Browser look at 390x844 and 320 wide if you can.

## Full checklist (journeys, grid, decisions, done sentences)
# FEATURE: city map redesign, /city/:citySlug/map (2026-12-25)
Owner: "I want a redesign of the https://www.bachatacalendar.co.uk/city/london-gb/map". Picked "1 Map and days". "keep it simple and intuitive".
Picture: ~/.claude/plans/city-map-mockups/choices.shots/1.png (source simple.cjs, variant sm1). No chips, search, list, ring.

## Journeys
1. Dancer: home map card -> map (HomeMapCard.tsx:97-98).
2. Dancer: home "tonight" card -> map?from=tonight: today picked; if empty, next day with events and says so.
3. Dancer or search visitor: opens the URL cold (SEO title; default city link buildSeoForRoute.ts:85).
4. Dancer: shared or reloaded link -> same day and pin (?day=, ?venue=).
5. Old link with ?type, ?q, ?venue=<old id>: ignored, opens normally, no error.
6. Out: "See event" -> /event/:id?occurrenceId=; Back returns to same day and pin.
7. Out: breadcrumb Venues > Map, header, footer, browser Back (leaves the page).
8. Dancer: town with no events -> No bachata listed + See London. Town whose next event is later than day 10 (Budapest, Istanbul) -> S17.
9. Organiser and signed-in dancer: same page as signed-out. Admin: no journey.

## Data sources
- ONE: RPC get_map_events_v1(city, today, today+90) via useMapEvents (unchanged; shares cache with home page). London 2026-12-25: 297 own-city rows, 34 events, 0 without flyer.
  Filters: day window in city time; past rows kept until 6h after end; NO cancelled filter; city OR ANY festival from any city;
  no limit in the client (London 312 rows; PostgREST max_rows not verified). No price, area, style, organiser.
  Screen assumes own-city, not-finished events. So: run isOnCityMap first; drop finished rows for today.
- Flyer: cover_image_url (organiser upload -> event row -> RPC -> card). Loaded resized via optimizedImageUrl (src/lib/imageCdn.ts).
- Rows without lat/lng (0 today): left off the map, never crash. No end time: show start only.
- Map tiles: Esri dark (vector if key, else raster), credit always shown. Venue list query and View venue: dropped.

## Grid (column "no access" struck for all rows: public page)
"std" = METHOD standard loading/error design, not drawn. "step 7" = drawn on the real screen before "build this".
| screen | empty | one | many | past | cancelled | loading | error | slow phone |
|---|---|---|---|---|---|---|---|---|
| day buttons | mocked (dashed) | mocked | mocked | n/a: starts today | step 7 | std | std | std |
| map + pins | mocked | step 7 | mocked (5; test 25) | n/a: finished dropped | step 7 grey pin | std | std: day kept, Try again | std: buttons work before tiles |
| tap card + flyer | mocked | mocked | step 7 (2-3 at one venue) | n/a: finished dropped | step 7 "Cancelled" | std; flyer box fixed size | broken flyer: box hidden | flyer lazy, text first |
| hero | n/a: always text | mocked | n/a | n/a | n/a | static, shows first | static | static |
| empty town | mocked | n/a | n/a | n/a | n/a | std | std | std |

## Silent decisions (default)
S1. Days: 10 (today + 9), two rows of five (owner click). Today empty: line "Nothing on today. N places on <date>." Otherwise "N places on <date>."
S2. Opens on the first day with events; no pin chosen; card says "Tap a pin to see what's on there."
S3. Finished events today are hidden. After-midnight party from yesterday shows under Today if the RPC returns it.
S4. Day with only cancelled events is not opened by default; its pin is grey and the card says "Cancelled".
S5. Card: venue name, flyer, event name, time (both when split), See event. No type label or price. No flyer: text only.
S6. Regular-night pattern, View venue link, fit-all button, coloured poster pins and clusters: removed.
S7. Same venue, several events: one pin, all listed in the card. Names hidden when pins crowd; dot stays tappable (44px).
S8. Day and pin live in the URL with replace (Back leaves the page). Bad or past ?day falls back to the opening day.
S9. Offline with no data: "No signal" + Try again. Failed tiles never block the card. Empty-map tap clears the pin.
S10. Hero like /djs: "Bachata in <City>" (H1), "Pick a day and see where to dance." Header, footer, breadcrumb kept. SEO description rewritten.
S11. Page works at 320 wide without sideways spill; from 768px map left, card right. Pinch and drag kept.
S12. Home page map card is not changed. No switch, no SQL, no new data stored. No money or stored-data choice.
S13. Pin tap (and a link with ?venue=) scrolls the card into view; no animation if the phone asks for reduced motion.
S14. Empty day: said once, in the line above the map; no card under the map.
S15. Events later than day 10 are not on the map (owner click 2026-12-25).
S16. Tapping the flyer opens the event, same as See event (owner click 2026-12-25).
S17. Town with only later events: "Next bachata in <City>: <date>." + See event; S1-S15 new defaults accepted (owner click "Accept all" 2026-12-25).
ANSWERED (owner clicks 2026-12-25): empty town = message + See London; Near me button KEPT (blue dot, no distances); S1-S12 accepted (View venue gone).

## Done sentences
1. Opening the London map shows the hero, 10 day buttons, one named pin per venue with events that day, zoom and Near me, nothing to filter.
2. Picking a day changes the pins at once and the line above the map names the day.
3. Tapping a pin brings the card on screen with each event's flyer; See event opens that exact night.
4. Back from the event returns to the same day and pin; reload does too.
5. A day with nothing is dashed, and picking it says so once and tells the person to pick another day.
6. Another city's festival never appears or moves the map; a finished event never appears.
7. If loading fails, a message and Try again show, and the picked day is kept (no typed input exists on this page).
8. A town with no events says "No bachata listed in <City> yet" with See London, never a blank map.
9. At 390x844 the live page matches the mockup; at 320 wide nothing spills sideways.

## Self-check (added after first pass)
Old shared links (journey 5), after-midnight party (S3), home card unchanged (S12), crowded pins (S7).
Not verified: prod VITE_ARCGIS_API_KEY; one-finger map drag vs page scroll on a real phone; offline behaviour.

## Critic picks (owner click "Pro", 2026-12-25)
C1. Map re-fits to the day's pins on EVERY day change (also after zoom, drag or Near me).
C2. A restored or new location never hides the pins; a visitor far from the city keeps the city view (dot may be off screen).
C3. Own small city-only map; home page EventMap untouched. Reuse isOnCityMap, groupPinsByLocation, useMapEvents, basemapTiles, vectorBasemap, MapLocateButton.
C4. ?venue= value must survive a day change (venue+coordinates key, not an occurrence id); ignored if that venue has nothing that day.
C5. First: try pin names with real London data at 390x844 on the real screen. Then test day filtering (filter before grouping), build, real-phone walk (drag vs scroll, Near me, Back).

## Second critic (owner click "Pro", 2026-12-25; verdict keep, claims verified)
P1. City centre comes from that city's own rows (cityCentre.ts knows only London/Bristol): empty ?day= and near-me on other cities.
P2. One pure function (rows, today, now, city -> days, pins, card, next date), tested first: after-midnight, split times, cancelled, no coords, foreign festival, later town.
P3. Change BOTH SEO descriptions (buildSeoForRoute.ts:89, app/cityCanonical.ts:76) and cityCanonical.test.ts:212; remove dead code (cityMapModel, venueNights, cityMap.css, venue mode) so knip passes.
P4. S13: no smooth scroll on reduced motion (CityMapScreen.tsx:45). Walk London + one other city on a phone.
