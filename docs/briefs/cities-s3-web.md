# Brief: Cities S3: guess the visitor city and show a nearby view (P920)
Brief-version: 2
Branch: claude/cities-s3-web
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 800 lines
Design: https://claude.ai/artifact/GcznxGYLAuz81L7MbeS2rw (drawing code: branch claude/cities-s3-draw, prototype/cities-nearby/)

## Goal
A visitor whose town has no bachata sees the closest cities and festivals instead of London or "not found". "/" opens the guessed city when it has events. Owner approved the drawing ("build this").

Read the brief and drawing with git fetch + git show FETCH_HEAD:<path>. Never run gh api.

## What main lacks
- a town with nothing on shows the nearby view instead of London or not found -- grep: city_nearby_v1

## Files
- app/routes/index.tsx
- app/routes/home.tsx
- src/contexts/CityContext.tsx
- src/lib/cityValidity.ts
- workers/app.ts
- workers/geo.ts
- tests/cfWorkersGeo.test.ts
- src/integrations/supabase/types.ts
- src/pages/Index.tsx
- src/modules/city-switch/openSavedCity.tsx
- src/modules/city-switch/CityButton.tsx (only if a guessed town with no slug needs it)
- tests for the above (new)
- src/modules/city-switch/NearbyView.tsx (new)

## What to build
1. Inventory first: list every case of the drawing (?case=madrid, mumbai, quiet, nothing, london in main.tsx) in INVENTORY.md in the PR body, with coverage count x of 5, before writing code.
2. NearbyView: copy prototype/cities-nearby/NearbyView.tsx from claude/cities-s3-draw to src/modules/city-switch/NearbyView.tsx. That exact file moves in; never rewrite it, small additions only. stub.ts and main.tsx show how props are built. Load it lazily so Leaflet adds nothing to first load elsewhere.
3. Data: one RPC city_nearby_v1(p_slug, p_lat, p_lng) returns jsonb. It is built in the admin repo (issue 3907, branch claude/cities-s3-db) and may not be applied yet. Hand-add its type. Shape: { city: {slug,name,country_name,country_code,lat,lng} | null, has_events_90d, near: [{slug,name,country_name,country_code,lat,lng,events_next_7d,km}] max 3 nearest first, festivals: [{id,name,city_name,country_name,lat,lng,km,start_date,end_date,poster_url}] upcoming max 40 by date; km/lat/lng may be null }. Slug mode: unknown or hidden slug = whole result null. Position mode: city = nearest listed city with events in 90 days within 40 km (has_events_90d true), else city null. A festival with null km or position: no distance, no map dot.
4. /city/<slug> with has_events_90d false: loader, then NearbyView, noindex, not in the sitemap. Hidden or unknown slug stays not found. A city with events is unchanged, byte for byte. Server render must not say "not found" for a valid empty town.
5. "/" with no saved city: read the guess before paint, the way openSavedCity does. Source: performance.getEntriesByType("navigation")[0].serverTiming, name "geo", description = URI-encoded JSON {country,city,lat,lng} (workers/geo.ts). No extra call to get the guess. No guess, or guess within 40 km of London: London as now. Otherwise London must not paint and then jump: show a loader, call city_nearby_v1 by position; city found = open its home; none = NearbyView with the guessed town name and position (country name from the code). After 2 s, an error, or a tap/scroll: London, no later jump, no spinner left.
6. A saved city always wins; then the guess is never read. The guess is never saved; only a tap on a city saves it. Crawlers get London.
7. NearbyView buttons: city row opens that city; festival row opens the festival page; Add an event goes to /add-events (or /start-organiser while that switch is off); Create free profile goes to sign-up and returns here, hidden when signed in; Change city opens the city picker. Back returns to the nearby view. Header, footer and join popup stay as on any city home. Parties, classes and tonight keep today's "Coming soon" note.
8. Remove the temporary /guess-check page (CHECK_PATH, checkPage, its tests). Keep the header and its cache rules: one visitor's guess never enters the shared cache.
9. No switch. Undo = revert the PR.
10. Tests: each case above, including a saved city beating the guess, the 2 s limit, a made-up slug still not found, Googlebot getting London, and typed words in "Tell us" kept on error. Nothing spills sideways at 320.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: browsing works; Create free profile shown; sign-up returns here
- No signal: standard error with retry on the nearby view; on "/" London stays; typed "Tell us" words kept
- Reload or Back: nearby view returns; picked city kept
- Second save: Tell us: a second tap does not send twice
- Account type: same for all; signed in hides Create free profile
- Off or not loaded: RPC missing or failing: "/" shows London; /city/<slug> behaves as today

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
