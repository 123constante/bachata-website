# Brief: Search C2 fix round: card image width + empty tab
Brief-version: 2
Branch: claude/search-c2-results
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR #2885 (continuation, push to the existing branch).
Size: 2 files, ~40 lines

## Goal
Dell walk of PR #2885 at 390x844 found two bugs. Fix both on the existing branch.
Locked design: docs/design/search-c-mockup.html.md on origin/brief/search-c-mockups, state 2 Enter results; match its px values.

## What main lacks
- empty-tab message when a tab has 0 results (Organisers 0 shows blank) -- grep: enter-results-tab-empty
- card images request an allowed Vercel width (480 not 400) -- grep: enterResultsImgW

## Files
- src/components/search/EnterResults.tsx (new)
- src/components/search/__tests__/SearchOverlayEnterResults.test.tsx (new)

## What to build
1. `EnterResults.tsx`: event card image calls `optimizedImageUrl(r.imageUrl, 400)`; 400 is NOT in vercel.json images.sizes (allowed: 96,160,320,480,640,960,1280) so Vercel returns 400 and 3 of 4 cards render a broken image icon. Use 480 via a const `enterResultsImgW = 480`. Also add `onError` on the card and row `<img>`: on error show the letter tile instead (local state per card).
2. `EnterResults.tsx`: when the selected tab has 0 results (e.g. Organisers 0 while All has 5) render `<div data-testid="enter-results-tab-empty">` with bold 15px "No organisers for &ldquo;term&rdquo;" (tab-specific word: events / organisers / people) and 13px muted "Try the All tab." plus a button "Show all" that selects the All tab. Padding 24px 12px, colours from the existing dark palette. Tab chips stay.
3. Tests (same test file): a tab with 0 shows the empty message and "Show all" returns to All; card img src contains `w=480` (or width 480 encoded) and never `w=400`; img error swaps in the letter tile.

## Situations
Tab with 0 results shows message, not blank / Show all returns to All / event image uses allowed width / image load error falls back to letter tile / existing 12 situations still pass.

## Do NOT touch
Any file not listed under Files. SearchOverlay.tsx, usePublicSearch.ts, ExplorePanel, calendar files, dialog.tsx, supabase/**, workflows, scripts/**, .env*. JSX punctuation via entities.

## Done when
One push to claude/search-c2-results; update PR body (Verified on real data / Phone QA blocks still valid); tests, tsc, lint green; last commit subject ends with the [worker-done ...] marker. Report "situations tested N of 5".
