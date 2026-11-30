# Brief: top nav v2 W3 -- search page rows + keyboard rule, behind VITE_ENABLE_NAV_V2

Branch: claude/top-nav-v2-search-rows
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, ~350 lines
Brief-version: 1

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-search-rows && git show FETCH_HEAD:docs/briefs/top-nav-v2-search-rows.md`.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).
Work from origin/main (W2 is merged there as 37b19ee66: `navV2` flag exists at src/lib/featureFlags.ts:20).

## Goal
Owner approved mockup v6 ("build this" 2026-11-30): https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs
When the search page is open and nothing is typed yet, it shows ONLY two swipe rows (navV2 on):
- Row 1 "Teachers & DJs this week": round photos (name under each) of teachers and DJs on events in the
  user's city in the next 7 days. Up to 8. Tap = `/people/<id>` (use `hrefFor('person', id)` from
  src/lib/searchEntities.ts).
- Row 2 "Tickets on sale": event cards (cover, name, day+date, city name) for events with tickets on sale.
  Up to 8. Tap = `/event/<public_event_id>` (check that /event/:id opens a festival correctly; one row today is
  a festival, Ritmo de Bachata Festival, Birmingham; if it does not, route festivals as the overlay does today).
- NOTHING else under the box: no Recent, no Popular searches, no Browse chips, no Upcoming festivals.
- Box hint ROTATES through real names taken from the two rows (people names, then event names), one every
  3 s. Static first name when prefers-reduced-motion. Stops once the user types. No rows = today's hint
  `Search events, venues, people...`.
- No results: `Nothing found for "<typed text>"` plus one tip line `Check the spelling, or try a teacher, DJ or
  venue name.` The typed text stays in the box (never cleared on no results or on an error).
- Phone back button closes the search (does not leave the page).
- Keyboard: on PHONE (useIsMobile) the input is NOT focused on open (SearchOverlay.tsx:99) and NOT focused
  after a row/chip tap (SearchOverlay.tsx:216 onPickTerm). Computer keeps autofocus. Same rule in
  HeaderSearch.tsx:173 (the useLayoutEffect focus on `expanded`).
Flag OFF: everything renders exactly as today (DiscoveryPanel and focus behaviour unchanged).

## Data (RPC, merged + applied in admin#2688)
`supabase.rpc('search_discovery_rows_v1', { p_city_slug: citySlug })` returns jsonb:
`{ people: [{ id, name, slug, avatar_url, kind: 'teacher'|'dj' }], events: [{ public_event_id, name,
next_start_utc, city_name, cover_url }] }`, each list max 8, already ordered; people always have a photo.
Unknown/inactive city or null slug = both lists empty. If the function is missing from
src/integrations/supabase/types.ts, copy how an existing untyped rpc call is cast (grep `rpc(` in src/hooks).

## What main lacks
- discovery rows hook -- grep: search_discovery_rows_v1
- rows component -- grep: DiscoveryRows

## Files
- src/hooks/useSearchDiscoveryRows.ts (new; react-query, key ['search-discovery-rows', citySlug],
  staleTime 5 min, degrade to empty lists on error like src/hooks/usePopularSearches.ts; enabled only when
  navV2 is on)
- src/components/search/DiscoveryRows.tsx (new; the two rows; horizontal scroll with snap, no scrollbar
  chrome, tap targets >= 44px in px not rem; images via optimizedImageUrl; loading = grey placeholders of the
  same size, no layout jump; a row with 0 items is not shown; both empty = blank area)
- src/components/search/SearchOverlay.tsx (navV2: DiscoveryRows instead of DiscoveryPanel, rotating hint,
  no-results text, phone focus rule, back button)
- src/components/search/HeaderSearch.tsx (safe-edit, 18 KB: ONLY the focus rule at :173, navV2 + phone)
- src/components/search/__tests__/SearchOverlayNavV2.test.tsx (new)

## What to build
0. Write INVENTORY.md first: every element of the search overlay today (file:line, phone + computer, empty /
   typing / results / no results / loading / error) and every element in the mockup, mapped keep / remove /
   new. Build only after it exists; report coverage count at the end. Do not commit it.
1. Back button (navV2 only): on open push one history entry (`history.pushState({ searchOverlay: true }, '')`);
   `popstate` while open closes the overlay without navigating. Close by X / Escape / backdrop when our entry
   is on top = `history.back()`. Close by a result/row tap or Enter-search = navigate with `{ replace: true }`
   so the extra entry is replaced (no dead back step). No double close, no loop.
2. Typed input is never lost: no reset on no results, RPC error, or search error; only X/Escape/back clear it.
3. Tests, table-driven, flag off/on: off = DiscoveryPanel shown + autofocus as today; on = rows only (no
   Recent/Popular/Browse/Upcoming festivals), rows hidden when empty, people link /people/<id>, event link
   /event/<id>, hint rotates (fake timers) and stops after typing, no-results text with typed text kept,
   phone = input not focused on open nor after a tap, computer = focused, back (popstate) closes, X calls
   history.back, row tap navigates with replace. HeaderSearch: phone no focus on expand, computer focus.

## Do NOT touch
src/components/GlobalHeader.tsx, src/modules/home-polish/**, src/components/search/DiscoveryPanel.tsx,
src/lib/searchRecents.ts, src/hooks/usePopularSearches.ts, supabase/**, migrations, workflows, scripts/**,
.env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and
"## Phone QA" (- Sizes checked: 320, 390x844, 1280 / - Walked: flag on, empty box, swipe both rows, tap a
person, tap an event, back button, no-results / - Not verified:); tests green; every CI job step that applies
has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
