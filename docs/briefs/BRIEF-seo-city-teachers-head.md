# Brief: server head for /city/:slug/teachers

Owner click 2026-12-03 ("Yes, new route"). Worker branch: claude/seo-city-teachers-head. One PR. Non-visual, no switch (the head only).
Read this brief with `git fetch origin brief/seo-city-teachers-head && git show FETCH_HEAD:docs/briefs/BRIEF-seo-city-teachers-head.md`. NEVER run `gh api`.

Size: 3 files, 60 lines (app/routes.ts, app/routes/list.teachers.tsx or a thin new route file, one test)

## Problem (live, 2026-12-03)
- `/teachers` serves title "Bachata Teachers in London | Bachata Calendar" and canonicals to `/city/london-gb/teachers`.
- `/city/london-gb/teachers` (the URL in the sitemap and the canonical) has NO framework route, so the catchall serves the root default: title "Bachata London - Events, Classes & Parties Calendar" and no canonical in the HTML. Google reads the canonical's head, so teachers searches show the home title.

## Change
Register a real framework route `city/:slug/teachers` in `app/routes.ts`, placed with the other `city/:slug...` and people routes, so it outranks the catchall. Same gate as the sibling `teachers` route (VITE_ENABLE_PEOPLE_SSR): read how `route("teachers", "routes/list.teachers.tsx")` is gated at app/routes.ts ~line 30 and follow it exactly.
- If RR7 needs a unique route id to reuse `routes/list.teachers.tsx`, pass `{ id: "city-teachers" }` as the third argument; otherwise a thin new file `app/routes/city.teachers.tsx` that re-exports from `list.teachers.tsx`.
- Its `meta` must come from `buildSeoForRoute("teachers", ctx)` for the city in `params.slug` (title, description, canonical = `/city/<slug>/teachers`). `src/lib/seo/buildSeoForRoute.ts` lines 87-90 already define the teachers title, description and path with a city context. Read `app/cityCanonical.ts` ~line 87-100 (pinned to `buildSeoForRoute('teachers', ...)`) and `src/modules/teachers-directory/teachersCity.ts` for how the city name resolves; unknown slug must behave like today (do not 500; fall back to the existing catchall behaviour or London).
- Keep the loader, headers and body of `/teachers` as they are. Hydration must still show the real Teachers page (same as /teachers).

## Not in scope
No change to `/teachers`, its canonical, or the sitemap. No DB change. Do not touch calendar density files.

## Tests
- A vitest that the route table contains `city/:slug/teachers` ahead of the catchall (follow an existing routes test if one exists: grep `routes.ts` in tests/ and app/).
- A vitest on the new meta: London gives the teachers title and canonical `https://www.bachatacalendar.co.uk/city/london-gb/teachers`; an unknown slug does not throw.
- Run: npm run test:unit for touched tests, npm run lint, npm run check:mojibake, tsc.

## PR body
From the template. "Verified on real data": the two live curls above (before) and, from the Vercel preview, the same two curls (after). Say "Not verified": production after deploy. Docs-only rule does not apply; if no .tsx/.css UI path is in the diff, delete the Phone QA section.
HTML entities in JSX, never raw unicode punctuation. Source files over 2 KB go through scripts/safe-edit.py (root CLAUDE.md).

## After merge (me)
Live check: curl `/city/london-gb/teachers` shows the teachers title and its canonical; `/teachers` unchanged.
