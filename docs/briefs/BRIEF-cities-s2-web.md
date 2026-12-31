# WEBSITE: cities S2, the city picker (owner clicked "Build this"; open problem P919)

Brief-version: 2
Size: 15 files, 1500 lines

Repo: 123constante/bachata-website. Work ON branch `claude/cities-pages-draw` (draft PR #3949; make it the real PR, new title `feat(cities): city picker`). Never run `gh api`. Merge origin/main first. No feature switch (METHOD: switches only for money and sign-in).

## Source of truth
`prototype/cities-pages/` is the approved, FROZEN mockup. `CityZoom.tsx` is the screen file: move that exact file into the app (`src/modules/city-switch/`); small additions allowed, no rewrite. The city button and its card come from `prototype/cities-pages/main.tsx`: same classes, sizes and words.
SPEC FIRST: extend `prototype/cities-pages/walk.mjs` to also write `prototype/cities-pages/spec/<case>.json` (tag, class, text, box, font, colour, padding, radius of every visible element of the picker and button, 390x844). Commit it, build against it, and re-run the same dump on the real build to compare.

## Data (admin job builds it in parallel)
RPC `list_city_picker_v1()` returns `slug, name, country_name, country_code, lat, lng, events_next_7d, aliases[]`. Map to CityZoom's `City` {slug,name,country,code,lat,lng,week}. Add the type by hand; the orchestrator regenerates types after the RPC is live. If the RPC is missing or errors, the picker shows its error state and London pages work as today.

## Build facts (each needs a test; first prove 9-15 are real before fixing)
1. Picker reads the list above; 0 events shows as 0.
2. Map centre and drag limit come from the list's centre, not `lib/cityCentre.ts`.
3. Choice is saved only when the person picks; a shared link or "/" never overwrites it (`contexts/CityContext.tsx`).
4. Search results stay above the phone keyboard (reuse `useAboveKeyboard`); phone Back closes the picker, not the page.
5. Search matches aliases and "UK".
6. Bare `/parties` and `/classes` use the chosen city (`lib/pageCity.ts`); the Dancers page city picker reads and sets the same choice.
7. Home card keeps the city name while loading and on error.
8. Home map is re-created when the city changes.
9. A new visit to "/" opens the saved city, not London (`app/routes/index.tsx`, CityContext).
10. "City being viewed" and "saved city" are separate: after a shared link, header and bottom-nav links stay on the viewed city.
11. A saved city that emptied or was hidden falls back to London, never "not found".
12. (covered by the list's centre) never London's map under another name.
13. Map page keeps the city button while loading and on error (`CityMap.tsx` returns early without a map).
14. Page titles use the city list's real name, not the slug (`lib/cityDisplayName.ts`).
15. Saved pick beats signed-in profile city; profile city applies only when nothing is saved.
Also: `pageCity.ts` treats any city named London as london-gb: use the slug. Sitemap and any "50 cities" limit take all cities. Button shows on home and map page. NOT in scope: guessed visitor city, "nearby" on a miss.
"/" is an edge-cached London page (`app/routes/home.tsx`): no server-side guess, Google keeps seeing London; never show London by guess while a saved city is loading.

## Six situations
- Signed out: picking works, saved on the device
- No signal: error state with Try again, typed search kept
- Reload or Back: picked city kept; Back closes the picker
- Second save: picking the same city twice changes nothing
- Account type: all alike
- Off or not loaded: loading state, never a guessed London; no switch

## Scope
Only city-switch, home map / CityMap, CityContext, pageCity, cityDisplayName, routes named above, Dancers city picker, sitemap, their tests. Do not touch calendar files listed as density-excluded in CLAUDE.md, supabase/**, money code.

## Done
Tests written first and seen red; unit, typecheck, lint chain, mojibake, perf budgets green locally (leaflet must not land in the home first load: lazy-load the picker); 390x844 and 320 wide with no sideways spill; PR body from template with "Verified on real data" and "Not verified".

## What main lacks
- changes: city picker over a map and city list -- grep: list_city_picker_v1

## Files
- src/modules/city-switch/
- src/modules/home-map/
- src/contexts/CityContext.tsx
- src/lib/pageCity.ts, src/lib/cityDisplayName.ts
- app/routes/index.tsx
- src/modules/dancers-directory/DancersScreen.tsx
- sitemap, tests, prototype/cities-pages/ (spec dump only)
