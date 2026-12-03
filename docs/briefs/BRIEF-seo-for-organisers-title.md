# Brief: for-organisers page title and description (SEO)

Owner click 2026-12-03 ("Titles: discounts + for-organisers"). Worker branch: claude/seo-for-organisers-title. One PR. Non-visual, text only.
Read: `git fetch origin brief/seo-for-organisers-title && git show FETCH_HEAD:docs/briefs/BRIEF-seo-for-organisers-title.md`. NEVER run `gh api`.

Size: 1 file + 1 test, about 15 lines (src/pages/ForOrganisers.tsx SEO_INPUT, one vitest)

## Problem (live 2026-12-03)
/for-organisers title is "For organisers | Bachata Calendar": no search words (no tickets, no bachata event, no London). Page is in the sitemap and sells the tickets feature.

## Change
In `src/pages/ForOrganisers.tsx` `SEO_INPUT` only (title and description; keep canonical):
- title: `Sell Tickets for Your Bachata Event in London | Bachata Calendar`
- description: `List your bachata event in London, sell tickets online, run raffles and manage it all from your phone.`
Do NOT change the h1 "For organisers" (tests/siteStructureS3c2.test.tsx asserts it). Do not touch /discounts (its title was set deliberately by a fabrication guard; leave).
Add to an existing test or a new tests/forOrganisersSeo.test.ts: SEO_INPUT.title equals the string above, length <= 70, canonical unchanged.
Source file over 2 KB: use scripts/safe-edit.py (root CLAUDE.md). HTML entities in JSX; this is a TS string, no entity change.

## Run
npm run test:unit for touched tests, npm run lint, npm run check:mojibake, tsc.

## PR body
Template. Verified on real data: the live curl above (before) and the same curl on the Vercel preview (after). Not verified: production after deploy. No .tsx UI path changes render, but ForOrganisers.tsx is .tsx: keep the Phone QA section, "Walked: head text only, no layout change".
