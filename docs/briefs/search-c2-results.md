# Brief: Search C2: Enter shows results inside the overlay (poster grid + tabs)
Brief-version: 2
Branch: claude/search-c2-results
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, ~330 lines

## Goal
On a phone with flag `searchExplore` on, pressing Enter (or tapping "Search all for ..." or a Recent row) shows the results INSIDE the search overlay as a poster grid with tabs All / Events / Organisers / People, instead of navigating to `/city/<slug>/search?q=`. Flag off or desktop: unchanged. Locked design: `docs/design/search-c-mockup.html.md` on origin/brief/search-c-mockups (`git show origin/brief/search-c-mockups:docs/design/search-c-mockup.html.md`), state strip item 2 "Enter results" (JS: `chipsHtml`, `evGrid`, `personRows`, `render()` branch `k && !focused`) plus its CSS. Copy its exact px values; do NOT use rem (site html font-size is ~13.5px on phones).

## What main lacks
- in-overlay Enter results view with tabs -- grep: data-testid="search-enter-results"
- bigger-limit search hook for Enter results -- grep: usePublicSearchFull

## Files
- src/components/search/SearchOverlay.tsx
- src/hooks/usePublicSearch.ts
- src/components/search/EnterResults.tsx (new)
- src/components/search/__tests__/SearchOverlayEnterResults.test.tsx (new)

## What to build
1. `usePublicSearch.ts`: add `usePublicSearchFull(term, citySlug)`: same RPC (`searchPublicV3` in src/lib/searchRpc.ts, upcoming only, `false` for all-time) with section limit 30, query key distinct from the typing hook, enabled only when term has 2+ chars. Do not change `usePublicSearch`.
2. `SearchOverlay.tsx`, only in the `isMobile && exploreOn` branch: new state `submitted: string | null`. Enter with no highlighted row, "Search all for" row tap, and Recent row tap (`runRecent`): call `pushRecent`, blur input, `setSubmitted(term)` and do NOT call `go()`. A highlighted row + Enter still goes to that row (unchanged). Typing again, tapping the box X, or tapping the box (focus) sets `submitted` to null (typing rows return). Back arrow with `submitted` set: clear text, `submitted` null, filters view (same as today's exploreBack). Keep history handling untouched (own history entry already covers it).
3. `EnterResults.tsx` (props: term, citySlug, onNavigate): renders `<div data-testid="search-enter-results">` with heading "Results for “term”" (16px/700, padding 12px 12px 4px, term in gold #ffa800), chip tabs All/Events/Organisers/People each with count, then sections. Events = 2-column poster grid (card style `.g`: bg card, 1px border #ffa80040, radius 12px, image aspect-ratio 4/3, title 14px/700 with matched letters gold, small line 12px muted); Organisers and People = rows (`.row`, min-height 56px, 44px round avatar with first letter via Array.from, name, role label). Section header `.eh` 16px/700 + count 13px muted. Tab chip: height 34px, padding 0 13px, 13px text, border 1px #ffa80055, radius 999px, selected = gold bg #ffa800 text #1a1200 weight 700. Use the existing result-image resolver output (`imageUrl`) and dark palette already in the overlay; no new colours.
4. Tap an event/person/organiser: `recordSearchResultClick` (same as `goTo`) then navigate to `r.href`.
5. Tab choice resets to All on a new submit. "Filters" chip is NOT included (out of scope).

## Situations (each needs a test)
Enter with 2+ chars shows results, no navigation / tabs filter sections and counts match / Enter with a highlighted row still navigates to it / Recent row tap shows results / no match: bold "Nothing for “term”" + "Check the spelling, try fewer letters." + "Clear search" button that clears the box / loading: skeleton or spinner, never blank / RPC error: message "Couldn’t search just now." + Retry button, typed text kept / typing again returns to typing rows / back arrow with results open clears and returns to Explore filters, picks kept / event with no image shows letter tile / single char (under 2) Enter does nothing / flag OFF or desktop: still navigates to `/city/<slug>/search` as today.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. No new flag. ExplorePanel, the Recent list and the typing rows from C1 stay as they are. Files over 2 KB: scripts/safe-edit.py / safe-write.py. JSX punctuation via entities (&ldquo; &rdquo; &rsquo; &mdash; &hellip;), never raw unicode.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green (`npm run test:unit` search tests, `npm run lint`, tsc); every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. End your report with "situations tested N of 12" and list any not done.
