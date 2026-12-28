# Brief: venues page, part 2 (SEO, server render, one London address)
Brief-version: 2
Branch: claude/venues-draw
Fix-of: #3862
Lane: careful (routing, redirect, server render).

Part 1 on this branch built the approved page in src/modules/venues-list/. Do not change its look or copy.
Never run `gh api`. Merge origin/main first. When done, take the PR out of draft.

## What main lacks
- /city/london-gb/venues is a second copy, not a 301 -- grep: routes/city.venues.tsx
- no ItemList data for venues -- grep: buildVenueListJsonLd

## Files
- app/routes/list.venues.tsx
- app/routes/city.venues.tsx (new)
- app/routes.ts
- app/cityCanonical.ts
- app/cityCanonical.test.ts
- app/lib/peopleListRows.places.ts
- src/lib/seo/buildSeoForRoute.ts
- src/lib/buildVenueListJsonLd.ts (new)
- src/lib/cityPath.ts

## What to build
Use the same row mapping as the page (venueFaces.ts), never a second copy.

SEO:
   - Server HTML of /venues: one H1 "Bachata venues in London", every London venue link with name, event
     name, full date ("Tuesday 29 December", never "Today"), station line and photo, the areas sentence,
     BreadcrumbList and ItemList JSON-LD (name + absolute venue URL, in screen order). Server-render the
     real screen if it is safe to; otherwise server cards with the same content. No hydration mismatch.
   - Title stays "Bachata Venues in London | Bachata Calendar". London description: "Find bachata venues
     in London by area and date. See each venue's next event, a photo and the walk from the nearest
     station." Other cities: "Bachata venues in {City}. See each venue's next event, a photo and the walk
     from the nearest station." (drop the last part when no row in that city has a station). Remove the
     "on one map" text in buildSeoForRoute and cityCanonical.
   - /city/london-gb/venues answers 301 to /venues and keeps ?area and ?date, for people and bots. Check
     that no crawler middleware answers before the redirect.
   - /city/<other>/venues is server-rendered with its own title and canonical (follow
     app/routes/city.teachers.tsx). Never a London title there.
   - Our own links for London go to /venues (fix once in buildCityPath if every caller allows it).
   - /venues?area=... keeps canonical /venues. Sitemap: do not change.
## Done when
- Tests: server HTML of /venues has one H1, all London venue links, breadcrumb and ItemList; 301 keeps
  the query; Birmingham never shows a London title or canonical; no hydration mismatch.
- Every CI step that applies to the PR run locally, PR checks green (the review-passed label is mine),
  PR out of draft with "Verified on real data" block and an honest "Not verified".

Size: 12 files, 500 lines

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: server page and redirect work for visitors and bots
- No signal: server read fails, the page still renders and the client shows "Couldn't load venues."
- Reload or Back: ?area and ?date survive the redirect and a reload
- Second save: n/a because nothing is saved
- Account type: same for every account
- Off or not loaded: no switch; server rows empty falls back to the client load
