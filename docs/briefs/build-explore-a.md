Branch: claude/build-explore-a
Size: 6 files, ~380 lines
Brief-version: 2
Model: opus

# Build the Explore filters page and results page behind flag searchExplore (default OFF)

Owner said "build this" (2026-12-05). The locked prototype is `docs/design/search-prototype-v6.html.md` (an HTML file with a .md name). Copy its CSS values exactly (sizes, colours, radii, text rules), never reinterpret them. Flag OFF: the site must not change at all. This is slice A of two. Slice B (typing rows, Enter poster grid, Recent list) comes later, so do NOT build those here.

## What main lacks
- No flag `searchExplore`. -- grep: VITE_ENABLE_SEARCH_EXPLORE
- The search overlay opens a discovery panel, not a filters page; there is no Explore filters screen with "Show N events" and no results page with removable pills. -- grep: ExplorePanel
- `useSearchResults` never runs on an empty query (`enabled: term.length > 0`), so filters alone return nothing. -- grep: term.length > 0
- Nothing calls the live DB function `search_public_v8` (empty query + filters returns events soonest first; adds a true `event_count`). -- grep: search_public_v8

## The spec
1. `src/lib/featureFlags.ts`: add `searchExplore: import.meta.env.VITE_ENABLE_SEARCH_EXPLORE === 'true'`, default OFF, one comment line.
2. `src/hooks/useSearchResults.ts`: add an opt `explore?: boolean` in SearchFilterOpts. When `explore` is true: call `search_public_v8` (same args as v7: p_query, p_city_slug, p_section_limit 8, p_include_past false, p_event_type, p_styles, p_date_from, p_date_to, p_format, p_category, p_level; the function is not in the generated types, so keep the existing `supabase.rpc as never as RpcCaller` cast), `enabled` is true even for an empty query, and the query key gets an `'explore'` tail. Add `event_count?: number` to `SearchResultsPayload` and pass it through (default 0). When `explore` is falsy, every line of behaviour and the query key stay byte-identical. Events come back soonest first for an empty query.
3. New `src/components/search/explore/ExplorePanel.tsx` (+ `exploreFilters.ts` for the pure helpers: state shape, the mapping from picks to RPC args and to URL params, the pill list). Rendered by `SearchOverlay.tsx` ONLY when `flags.searchExplore` AND the viewer is on a phone (below `md`; reuse the overlay's existing `isMobile`). Computer and flag OFF keep today's overlay.
   - Opening search (header Search button, `useSearch().openSearch`) shows the Explore filters page, keyboard CLOSED (the overlay already skips auto-focus for navV2 on mobile; reuse that). Top row = back button, a search bar (tapping it is slice B: here it only focuses the input and shows nothing new, keep the existing typed-search behaviour of the overlay for a non-empty query), no new typing UI.
   - Page content, top to bottom (prototype `exploreHtml`, classes `.fp`, `.sec`, `.seg`, `.tl`, `.rowc`/`.pl`, `.city`, `.brw`): title "Explore" (h2 24px/800); Level (segmented Any / Beginner / Mixed / Strong; maps to `levels` tokens the v6 path already uses, read SearchResults.tsx for the exact tokens); Type tiles Party, Class, Workshop, Masterclass (genre, `categories`) and Festival, Course (format, `formats`); Style chips from `FAVORITE_STYLE_OPTIONS` in `src/components/profile/dancerConstants.ts` (7); When chips: Upcoming (default), This weekend, Next 7 days, This month, Pick dates (opens the existing date sheet; grep how SearchResults.tsx does its date range, reuse it, do not write a second picker); City row showing the current city with "Change" (opens the existing city picker; reuse); Browse tiles: Teachers `/teachers`, DJs `/djs`, Organisers `/organisers` (plain links to the existing list pages, check the real route names in src/App or routes; no Venues, no Cities tile).
   - HIDE the Level row when no upcoming event has a level. Source: the page's own v8 probe call (empty query, no filters) already returns `events[].derived_level`; show the row only if at least one event in that probe has a non-null `derived_level`. (Today all 42 prod events have null levels, so the row is hidden in practice. Test both cases.)
   - Pinned footer `.sfoot` (Reset on the left 32%, orange "Show N events" on the right, prototype `.go`): N = `event_count` from v8 for the current picks, fetched after a 300 ms pause (debounce; the key changes with the picks). While loading: label "Show events" with no number. Error: label "Show events", the button still works. N = 0: label "No events match", button disabled with the reason visible. N = 1: "Show 1 event".
   - Starts clean every time the overlay opens; closing it drops all picks. Reset clears picks.
4. Results page (same panel, after "Show N events"): h2 "N event(s)" (true `event_count`), the picks as removable pills (prototype `.chips` + `.chip.on` with a close mark; tap removes one pill and refetches; removing the last pill shows all upcoming), then the events as a 2-column poster grid grouped by day with the day headers `.day` (prototype `evGrid`: poster 4/3, title 14px/700, small line "Sat 5 Dec, 9:30 PM · London"; use the real poster_url with the existing image component and its fallback gradient when null; "Tonight"/"Tomorrow" labels for the first two days; London day-rollover rules: use the existing `londonDate.ts` helpers, never `new Date()` date maths). 8 events per v8 section limit is NOT enough for a results page: add `p_section_limit: 60` for the explore results call only, and a "Show more" button that raises it by 60 up to 200 (events over the cap: say "Showing the first N"). Tapping a card goes to `/event/<id>` using the existing link helper and records `recordSearchClick` as the old overlay does. Empty: "No events match" + "Try removing a filter." + a Reset button. Error: message + Retry, picks kept.
5. Back, in order: results -> filters page (picks kept) -> close overlay. The phone Back button and swipe do the same (the overlay already owns a history entry for navV2; extend that, do not add a second listener). Reduced motion: no slide.
6. Deep links: `/search?q=...&eformat=...` etc still open the existing SearchResults page unchanged (this slice does not touch pages/SearchResults.tsx).
7. Rules: design-density applies; px font sizes only (root font ~13.5px on phones); HTML entities in JSX for punctuation; files over 2 KB go through the safe-edit / safe-write scripts; no migration (DB is done), no new dependency. Do not touch the calendar files named in CLAUDE.md "Density exclusions". Do not build typing rows, the poster grid for typed search, or Recents (slice B).

## Situations (each needs a test; table-driven vitest)
- Flag OFF: SearchOverlay renders exactly as today, no ExplorePanel, hook key unchanged.
- Flag ON, phone: opens clean; picks change the button; Reset; Show opens results; pill removal; last pill removed = all upcoming; Back order; closing drops picks.
- Level row hidden when every probe event has a null level; shown when one has a level.
- Counts: loading, error, 0, 1, many; debounce (rapid picks fire one request).
- Results: 0, 1, many, over the first page (Show more), an event with no poster, a cancelled/ended series never shown (v8 is upcoming only), city = all.
- Typed input is never lost on an error; the overlay's existing typed search still works with the flag on.
- md and up: unchanged.

## Files
featureFlags.ts, useSearchResults.ts, SearchOverlay.tsx, explore/ExplorePanel.tsx, explore/exploreFilters.ts, one test file `src/components/search/__tests__/explorePanel.test.tsx`.

## Prototype checklist
- [ ] Explore page: Level (hidden today), Type tiles, Style chips, When chips, City row, Browse (Teachers, DJs, Organisers only), pinned Show N events
- [ ] Show N -> results with removable pills, 2-col poster grid by day
- [ ] Flag OFF = today's overlay, byte for byte
- [ ] Every control goes to its real destination (TAP TABLE in the handover: control | destination | prototype/OLD)

## Finish
Run the new test, the existing search/overlay tests, `npx tsc --noEmit -p .`, `npm run lint`, `npm run check:mojibake`, `npm run pre-ship`. One PR "feat(search): Explore filters + results behind searchExplore (OFF)". PR body: files, tap table, exact "Verified on real data" (shape survey: counts only from the v8 probe on prod, read-only) and "Phone QA" blocks with an honest "Not verified" (the flag-on walk at 390x844 is the orchestrator's, on the Dell). Never merge.
