# Brief: fix review finding on PR #2807 (city teachers head)

Worker branch: claude/seo-city-teachers-head (existing, PR #2807). Push to the SAME branch, no new PR.
Read with `git fetch origin brief/seo-city-teachers-head-fix && git show FETCH_HEAD:docs/briefs/BRIEF-seo-city-teachers-head-fix.md`. NEVER run `gh api`.

Size: 2 files, 40 lines (app/routes/city.teachers.tsx, its test)

## Finding (independent review, verified)
`app/routes/city.teachers.tsx` meta ignores `params.slug`: every slug gets London's title and a canonical to /city/london-gb/teachers. Prod 2026-12-03: only london-gb is is_active, so the sitemap lists only london-gb, but any other slug (inactive city, unknown) must not canonical-fold into London silently, and a future active city must not get a London head.

## Change
`meta` takes `{ params }`. Rules:
- `params.slug === DEFAULT_TEACHERS_CITY` (london-gb): exactly today's head (London title, canonical /city/london-gb/teachers).
- Any other slug: same London title/description but `noindex: true` and NO canonical to London (use buildSeoForRoute's `ctx.noindex`; see src/lib/seo/buildSeoForRoute.ts, added in #2799, and app/routes/dancers.tsx for how a route passes it). Read how buildSeoForRoute builds the canonical so the canonical for non-London is either self (`/city/<slug>/teachers` via entitySlug) or omitted, never London.
- Comment in the file: only London is active today; when a second city goes active, resolve its name from the cities table in a loader here, and drop the noindex for it. Add this to the PR body as a follow-up note.

## Tests
- london-gb: title and canonical as before.
- a second slug (use `majorca-es`): noindex true, canonical does not equal the London URL, nothing throws.
- Run npm run test:unit for touched tests, lint, check:mojibake, tsc.

## Done
Push to claude/seo-city-teachers-head, final commit subject ends with the done tag you are given. Update the PR body "Verified on real data" with the prod fact above.
