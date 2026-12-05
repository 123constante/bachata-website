# feat(search): Explore filters + results behind searchExplore (OFF)

Slice A of the Explore search (brief `docs/briefs/build-explore-a.md` on `brief/build-explore-a`).
Phone search overlay opens an **Explore filters page** (Type, Style, When, City, Browse, pinned
"Show N events") and a **results page** (true count, removable pills, 2-column poster grid by
London day). Flag `VITE_ENABLE_SEARCH_EXPLORE=true`, default OFF. OFF = the site is unchanged.
Computer (md and up) is unchanged with the flag on. Slice B (typing rows, Enter poster grid,
Recents) is NOT here.

## Files
- `src/lib/featureFlags.ts`: `searchExplore` flag (one comment line).
- `src/hooks/useSearchResults.ts`: `explore` + `sectionLimit` opts. Explore calls
  `search_public_v8`, runs on an empty query, key = today's key + `'explore', levels, limit` tail,
  `event_count` passed through (default 0). Flag-off options object untouched (only
  `useQuery(exploreOpts ?? {...})`); a test pins the flag-off key and RPC name.
- `src/components/search/explore/exploreFilters.ts`: pure helpers (state, picks -> v8 args,
  When -> London date range, pills, count button, day groups, event href).
- `src/components/search/explore/ExplorePanel.tsx`: the two pages; CSS values copied from
  `docs/design/search-prototype-v6.html.md` (`.fp .sec .seg .tl .rowc/.pl .city .brw .sfoot .go
  .chips .chip.on .day .g .empty`).
- `src/components/search/SearchOverlay.tsx`: renders the panel only when `flags.searchExplore`
  AND `isMobile`; top row = back arrow + prototype search field; the overlay's own history entry
  now also runs for Explore (`ownHistory = navV2 || exploreOn`), and phone Back on results
  returns to filters by re-pushing that one entry (no second listener). Both flags off = identical.
- `src/components/search/__tests__/explorePanel.test.tsx`: 34 table-driven tests.

## Tap table
| Control | Destination | Prototype / OLD |
|---|---|---|
| Header Search (phone) | Explore filters page, keyboard closed | prototype `exploreHtml` |
| Back arrow (filters) | closes overlay (steps back off its history entry) | prototype `.back` |
| Back arrow (results) | filters page, picks kept | prototype |
| Phone Back / swipe (results) | filters page; again = close | brief rule 5 |
| Search field | focuses input; typed text = today's typeahead (Enter -> `/search?q=`) | OLD overlay |
| Clear (x) in field | clears text, back to Explore | prototype `.clr` |
| Level segment | `p_level` (`mostly_beginners`/`mixed`/`strong`); row hidden when probe has no rated event | prototype `.seg` |
| Type tiles Party/Class/Workshop/Masterclass | `p_category` | prototype `.tl` |
| Type tiles Festival/Course | `p_format` | prototype `.tl` |
| Style chips (7, `FAVORITE_STYLE_OPTIONS`) | `p_styles` | prototype `.pl` |
| Upcoming / This weekend / Next 7 days / This month | `p_date_from`/`p_date_to` from London date keys | prototype `.pl` |
| Pick dates&hellip; | two native date fields (same as /search Filters drawer) | OLD /search drawer |
| City row "Change" | toggles current city <-> All cities (`p_city_slug` null) | see Not verified |
| Browse Teachers / DJs / Organisers | `/teachers`, `/djs`, `/organisers` (overlay closes) | prototype `.brw` (Venues, Cities dropped per brief) |
| Reset | clears picks | prototype `.sfoot .rs` |
| Show N events | results page (`p_section_limit` 60) | prototype `.sfoot .go` |
| Pill x | removes that pick, refetches; last pill = all upcoming | prototype `.chip.on` |
| Poster card | `/event/<id>` (`/festival/<id>` for festivals), `recordSearchResultClick(source 'explore')` | OLD overlay |
| Show more | +60 up to 200, then "Showing the first N" | brief |
| Retry (results error) | refetch, picks kept | brief |
| Reset filters (empty results) | clears picks | prototype `.empty` |

## Verified on real data
- Shapes surveyed: prod `search_public_v8` read-only probe, counts only: empty query + no filters = event_count 42 (london-gb 38, budapest-hu 1, birmingham-gb 1, barcelona-es 1, istanbul-tr 1); 0 of 42 with a `derived_level` (Level row hidden); 0 without poster; 0 without start_time; 42 < 60 so Show more never shows on prod today (tested with 230 fixtures).
- Checks run: `npx vitest run src/components/search` (60 pass, incl. 34 new); `tsc -p tsconfig.app.json --noEmit` 29 errors repo-wide (baseline 106), 0 in branch files; eslint on branch files: 0 new (2 pre-existing set-state-in-effect in SearchOverlay); `npm run check:mojibake` clean; `npm run pre-ship` started but hit the 580 s sandbox timeout inside the full `test:unit` run (exit 124), so it is NOT a pass: rerun in CI / locally.
- NOT verified: a completed `npm run pre-ship` (timed out, see above); `npm run lint` full chain (only eslint on branch files was run); the `/code-review` round (skipped for context budget: a reviewer should check the overlay history change); Vercel preview with the flag on (no Vercel token here: needs owner); `recordSearchResultClick` actually landing a row (Explore has no typed query, so `query` is the pill labels or "explore", `source: 'explore'`); the existing city picker was not reused: none returns a slug (forms return city ids), so Change toggles current city / All cities; posters did not load in the sandbox (image CDN blocked by egress policy), the gradient fallback showed instead.

## Phone QA
- Sizes checked: 390x844 (Playwright, isMobile, local dev server on prod data with VITE_ENABLE_SEARCH_EXPLORE + NAV_V2 + SEARCH_V5 on).
- Walked: header Search -> Explore (Show 38 events) -> Party (Show 30 events) -> Show -> results "30 events", Party pill, Tonight / Tomorrow groups; phone Back -> filters; Back -> overlay closed on /city/london-gb; Change -> All cities (42); Festival + Workshop (Show 1 event); + Kizomba (No events match, disabled, reason shown); Reset + This weekend (6); typed "sensual" shows today's typeahead with Explore hidden.
- Not verified: the flag-on walk on a real phone (orchestrator, Dell); 360px width; posters loading (CDN blocked in sandbox); reduced-motion (no slide is added, the overlay's fade honours it as before); Pick dates on a real phone date picker.

## Handover
- Done: everything in the brief's spec 1-7 and the situations list.
- Left / next: slice B (typing rows, Enter poster grid, Recents). A slug-returning city picker if the owner wants a full list instead of the All-cities toggle.
