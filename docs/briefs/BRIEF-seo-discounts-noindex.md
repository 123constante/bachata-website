# Brief: noindex /discounts and drop it from the sitemap (SEO)

Owner click 2026-12-03 ("Noindex /discounts"). Worker branch: claude/seo-discounts-noindex. One PR. Non-visual, head and sitemap only.
Read: `git fetch origin brief/seo-discounts-noindex && git show FETCH_HEAD:docs/briefs/BRIEF-seo-discounts-noindex.md`. NEVER run `gh api`.

Size: 3 files, 20 lines (src/lib/seo/buildSeoForRoute.ts, app/routes/sitemap.tsx, one test)

## Problem (live 2026-12-03)
/discounts is a near-copy of /organisers (title "Bachata Organisers With Upcoming Events in London", description admits "no membership or discount programme exists yet"). It is in the sitemap at priority 0.5 and has no noindex. Duplicate thin page.

## Change
1. `src/lib/seo/buildSeoForRoute.ts`: add `noindex: true,` to the `discounts` spec, exactly as `search` and `allProfiles` do (lines ~131, ~137). Title and description stay as they are (a fabrication guard set them; do not edit the copy).
2. `app/routes/sitemap.tsx` line ~50: delete the `{ path: "/discounts", ... }` entry. Check nothing else (a sitemap test, a count) pins it: grep tests/ for "/discounts" and "sitemap"; update only assertions that list it.
3. Do NOT remove the route, the page, or its footer/nav links. Do not touch the discounts copy. Do not touch calendar density files.

## Tests
- vitest: `buildSeoForRoute('discounts', { cityDisplay: 'London' })` has noindex true, and `seoInputToMeta` of it emits robots `noindex`. Put it in tests/seoBuilder.test.ts next to the discounts test (line ~14).
- vitest or existing sitemap test: the sitemap static list no longer contains `/discounts`.
- Also confirm `/city/<slug>/discounts` (clientPageMeta CITY_TAB, same route id) now carries noindex too; that is intended.
- Run: npm run test:unit for touched tests, npm run lint, npm run check:mojibake, tsc.

## PR body
Template. Verified on real data: live curl of /discounts robots meta (none today) and sitemap entry (present today) before; the same on the Vercel preview after. Not verified: production after deploy. If no .tsx/.css UI path is in the diff, delete the Phone QA section.
Source files over 2 KB go through scripts/safe-edit.py (root CLAUDE.md).

## After merge (me)
curl /discounts shows robots noindex; sitemap.xml has no /discounts.
