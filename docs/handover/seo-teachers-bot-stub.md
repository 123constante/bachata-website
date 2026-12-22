# Handover: search bots get the SSR /city/:slug/teachers page

Branch `claude/seo-teachers-bot-stub`. Tracks docs/briefs/BRIEF-seo-teachers-bot-stub.md.

## Done
- `app/cityCanonical.ts`: new `citySubpageHasSsr(segments)`, true only for `/city/:slug/teachers`.
- `middleware.ts` city case: `if (isSearchBot && citySubpageHasSsr(segments)) return next();` after the bare-city rule, before the meta stub. Social bots still get the OG card. Unknown subpaths still 404 (that check sits after the new line and is unchanged).
- `app/cityCanonical.test.ts`: teachers true; map, calendar, classes, parties, dancers, unknown, bare city and a deeper path false.

## Step 0 (flag)
`VITE_ENABLE_PEOPLE_SSR` gates `route("city/:slug/teachers")` in app/routes.ts. docs/arcs/site-structure.md records it ON since 2026-11-27. The value is not in the repo (vercel.json and env docs do not set it), so the prod env is not confirmed from here.

## Step 2 (noindex)
Nothing to add. `citySubpageNoindex` and the `VITE_ENABLE_TEACHERS_DIRECTORY` flag no longer exist in code; only old docs mention them. city.teachers.tsx already emits noindex for any non-London slug and an indexable head for London.

## Verified
- `npx vitest run app/`: 180 files, 3354 tests pass.
- tsc run on the pre-commit tree: 0 errors in middleware.ts and app/cityCanonical*.

## Not verified
- Prod value of VITE_ENABLE_PEOPLE_SSR (doc evidence only).
- Middleware UA behaviour (googlebot -> next, facebookexternalhit -> card) is not unit-tested, because middleware.ts cannot be imported by tests. Only the predicate is tested.
- No browser walk: no screen change.
