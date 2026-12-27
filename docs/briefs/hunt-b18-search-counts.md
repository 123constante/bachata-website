# Brief: fix(search): section headers show the true totals, not the capped row count (B18)
Brief-version: 2
Branch: claude/hunt-b18-search-counts
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 6 files, 150 lines
Design: existing screens, same look. Only the number inside the header brackets changes.

## Goal
"Events (N)" in the phone search overlay states how many match, not how many rows were fetched.

## What main lacks
- The overlay reads only rows, never the server totals -- grep: section_counts in src/components/search/SearchOverlay.tsx
- The enter-results view does the same -- grep: section_counts in src/components/search/EnterResults.tsx

## Files
- src/hooks/usePublicSearch.ts
- src/hooks/useSearchResults.ts (where section_counts is already read)
- src/components/search/SearchOverlay.tsx (header near line 435)
- src/components/search/EnterResults.tsx (Header, lines 133 to 144)
- tests beside them

## What to build
Pass section_counts through both hooks (searchPublicV3 returns rows only today). Header number = the total for the kinds that section holds (People = its people kinds added up). If the reply has no section_counts, show the row count as today. Where a tab or filter narrows the rows, keep the number honest for what the header labels. Do not change SearchResults.tsx.

## Tests (each red on unfixed code first)
- 3 rows with a total of 57 shows (57) in both views; no section_counts shows the row count.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.

## Six situations
- Signed out: search works as today.
- No signal: existing loading and error states unchanged.
- Reload or Back: counts come with the cached rows.
- Second save: nothing is saved.
- Account type: no difference.
- Off or not loaded: no section_counts falls back to the row count.
