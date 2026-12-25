# City map build: handover (dt_2c379dda456d)

Branch: claude/city-map-build. Code head: fed80f2f0f7f2305bd962590817955bf390cb1eb.
State: built. No PR opened, because the brief says "Do not open a PR" (the dispatch prompt's generic text asks for one). Preview URL not looked up: api.vercel.com is blocked from the session.

tsc run on fed80f2: 0 errors in branch files.

## Checks
- Pass: typecheck, build, knip, mojibake, dancer-area isolation, integrity, city map unit and page tests.
- test:unit: 43255 passed, 17 failed (eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup contracts and integrityCouldNotRun; none touched here; not compared with main).
- Same result on main: check:images AUDIT_STRICT=1, lint:architecture (50), check-lazy-route-css (28 new, 2 stale), bundle-budget (vite.config alias not readable).
- Not run: e2e smoke (no spec covers this route), full lint chain, a separate code-review pass.

## Small choices to tick
- London with nothing listed offers "See all events" (home), since "See London" would point at itself.
- City time zone comes from cities.timezone; London until loaded.
- ESLint (informational) flags the mount flag in src/pages/CityMap.tsx, the same pattern the old page had.

## Next
Open the PR with the body below, then walk London and one other city on a real phone (drag against scroll, Near me, Back).

## PR body

City map redesign on real data: ten day buttons, one pin per venue, a card with flyer and See event. Replaces the venue list, search and type chips.

Deleted with the old page: cityMapModel.ts, venueNights.ts, cityMap.css and their two test files (no other importer). Changed tests: the city map SEO description changed, so app/cityCanonical.test.ts and tests/middlewareCityCanonical.test.ts pin the new sentence.

## Verified on real data
- Shapes surveyed: get_map_events_v1 per city on prod, SELECT only (London 312 rows: 3 cancelled, 256 split class/party, 15 other-city rows, 0 without coordinates, end time or flyer; many cities have only other-city rows)
- Checks run: unit tests for the day model and the six page states; test:unit (17 failures, all in network contract and tool-environment tests in files this branch does not touch); typecheck; build; knip; mojibake; dancer-area isolation; integrity
- NOT verified: e2e smoke not run; PostgREST max_rows; prod map key; check:images strict, lint:architecture, check-lazy-route-css and bundle-budget fail locally the same way on main

## Phone QA
- Sizes checked: 390x844 and 320x700, no sideways spill
- Walked: London opening day, pin tap, card, reload, day change; Budapest later date; Barcelona empty town; load error
- Not verified: real phone (one-finger drag against page scroll, Near me, Back from an event); map tiles and flyers (blocked in the sandbox browser); offline in a real browser
