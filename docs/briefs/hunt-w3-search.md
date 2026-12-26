# Brief: fix(search): style filter finds events, counts are true, no links to missing pages (B13 B18 B99)
Brief-version: 2
Branch: claude/hunt-w3-search
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 15 files, 550 lines
Design: existing screens. No new control. Only visible changes: event style filter labels, result counts, and plain text where a link led to "Page not found".

## Goal
A visitor who filters by style sees the matching events, sees true totals, and never taps through to a 404.

## What main lacks
- No section_counts read -- grep: section_counts in src
- No linkable read -- grep: linkable in src

## Database (already live on prod; do not write SQL)
- search_public_v3, v7, v8 answer section_counts: true matches per section before the cap. v7/v8 sections: events, organisers, people, venues, vendors, cities. v3: events, organisers, teachers, djs, dancers, venues. total_count is still the capped sum.
- v7/v8 compare p_styles by key, so any spelling works.
- Search people and v3 teacher rows carry linkable; linkable_roles lists roles whose page exists. The event page payload carries venue.linkable.

## Files
- src/pages/SearchResults.tsx
- src/components/search/explore/ExplorePanel.tsx
- src/hooks/useSearchResults.ts
- src/hooks/usePublicSearch.ts
- src/lib/searchRpc.ts
- src/lib/searchEntities.ts
- src/modules/event-page/bento/blocks/VenueBlock.tsx and the mapping that fills its location
- tests beside them

## What to build
1. B13: the EVENT style filter (SearchResults and ExplorePanel) offers: Bachata, Sensual Bachata, Dominican Bachata, Salsa, Kizomba, Urban Kiz, Zouk, Brazilian Zouk. Dancer profile styles (FAVORITE_STYLE_OPTIONS) and the dancer results filter stay as they are. A style already in the URL must not break the page.
2. B18: the /search page asks for p_section_limit 50 (the server cap). Every printed per-section or result total comes from section_counts, falling back to today's number when it is absent. When rows received are fewer than the true count, say so in the existing count text (for example "50 of 119"). Add no button.
3. B99: a row with linkable false renders as the same row without a link. A person with linkable_roles links only to a role listed there. VenueBlock with venue.linkable false shows name and address as plain text; map and directions stay. Missing flag = linkable, as today.

## Tests (each red on unfixed code first)
- Each new event style label reaches p_styles.
- Count text uses section_counts, and falls back without it.
- linkable false renders no anchor, in search rows and in VenueBlock; missing flag still links.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: search and event pages are public and work the same.
- No signal: today's error state; the typed query and chosen filters stay.
- Reload or Back: query and filters come from the URL as today.
- Second save: nothing is saved.
- Account type: same for every account type.
- Off or not loaded: without section_counts or linkable the screen behaves as today.
