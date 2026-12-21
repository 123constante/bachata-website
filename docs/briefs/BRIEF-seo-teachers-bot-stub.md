# BRIEF: let search bots see the real /city/:slug/teachers page

Brief-version: 2
Design: none (no screen; middleware + tests)
Size: 3 files, about 40 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch: claude/seo-teachers-bot-stub. One PR. Never merge or approve. Never run `gh api`; read this brief with `git fetch origin brief/seo-teachers-bot-stub && git show FETCH_HEAD:docs/briefs/BRIEF-seo-teachers-bot-stub.md`.
Owner approved 2026-12-21 (SEO audit). No screen changes.

## Problem
middleware.ts `case 'city'` serves Googlebot/Bingbot a meta-only OG stub for /city/london-gb/teachers (about 8 words of body). The real server-rendered page exists: app/routes/city.teachers.tsx (registered in app/routes.ts under the VITE_ENABLE_PEOPLE_SSR gate, commit 563d9535b). Bare /city/:slug already does `if (isBareCity && isSearchBot) return next();`.

## What main lacks
- search bots get the SSR teachers page: grep `isSearchBot` in middleware.ts near the city case; only the bare-city line uses it.

## What to build
0. Check first: is VITE_ENABLE_PEOPLE_SSR on in prod (vercel.json, env docs, `grep -rn VITE_ENABLE_PEOPLE_SSR`)? If next() would NOT reach city.teachers.tsx in prod, STOP and report in the handover; change nothing.
1. In middleware.ts city case, for a self-canonical listing that has a server route (only `teachers` now), a search bot (`isSearchBot`) gets `return next()` BEFORE the meta stub. Social bots keep the OG card. Put the rule in app/cityCanonical.ts as a small named function (middleware cannot be imported by tests), e.g. `citySubpageHasSsr(segments)`.
2. Keep noindex: when VITE_ENABLE_TEACHERS_DIRECTORY is not 'true', the SSR route must still emit noindex (citySubpageNoindex). Check city.teachers.tsx does; if not, add it there with a test.
3. Tests in app/cityCanonical.test.ts: teachers subpath true; map, calendar, other listings, bare city false. Run `npx vitest run app/` plus tsc.
4. Handover docs/handover/seo-teachers-bot-stub.md with Verified / Not verified.

FAILURE LIST (tested): googlebot UA on /city/london-gb/teachers goes next(); facebookexternalhit UA still gets the card; unknown subpath still 404; bare city unchanged.

## Files
- middleware.ts
- app/cityCanonical.ts
- app/cityCanonical.test.ts
- app/routes/city.teachers.tsx (only if step 2 needs it)
- docs/handover/seo-teachers-bot-stub.md (new)
