# Brief: Search slice C1: typing rows in the dark palette (flag searchExplore)
Brief-version: 2
Branch: claude/search-c1-rows
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, ~220 lines

## Goal
On a phone with flag `searchExplore` on, typing in the search box shows result ROWS in the overlay's dark palette. Today it renders the old light-palette `body` inside the dark overlay. Locked design: `docs/design/search-c-mockup.html.md` on origin/brief/search-c-mockups (`git show origin/brief/search-c-mockups:docs/design/search-c-mockup.html.md`), state "1 Typing". Owner said "Build this" 2026-12-05. This is slice C1 only: Enter behaviour is NOT changed (still goes to /city/<slug>/search?q=); C2 handles that later.

## What main lacks
- Typing rows for the Explore search overlay in the dark palette, testable by id -- grep: search-typing-rows

## Files
- src/components/search/SearchOverlay.tsx
- src/components/search/__tests__/SearchOverlayTypingRows.test.tsx (new)
- docs/search-c1-INVENTORY.md (new)

## What to build
0. Write INVENTORY.md first (put it at docs/search-c1-INVENTORY.md in the PR): every field, state and option the typing rows show today in SearchOverlay.tsx `body` (Search-all row, each group, row parts, empty, loading, keyboard), each with file:line, plus the same in the mockup (docs/design/search-c-mockup.html.md state 1) and any GAP. Admin app and public page: n/a for this screen, say so. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. In SearchOverlay.tsx, in the `isMobile && exploreOn` branch only, when `hasQuery`, render a NEW dark rows block (wrapper `data-testid="search-typing-rows"`) in place of the shared light `body`. Keep `body` untouched for the non-explore branches (flag off, desktop): unchanged.
2. Rows reuse the existing `grouped`/`flatRows` data and ordering (Events, Venues, People, Organisers, Vendors, Places), `goTo(r, idx)` click, keyboard (ArrowUp/Down, Enter pick) and `activeIndex`. Keep the first row "Search all for <q>" (Enter submits as today), restyled dark. Keep `role="listbox"`/`option` semantics and `id="search-overlay-listbox"`.
3. Group heading (mockup `.eh`): flex, items centre, gap 8px, font-size 16px, weight 700, padding 12px 12px 4px, text "<Label> <small>(n)</small>" where small = colour #b4bbc6, weight 500, 13px, n = rows shown in that group. No calendar icon in the typing state. No "Results for" heading. No tabs or chips in the typing state.
4. Row (mockup `.row`/`.rw`): button, flex, align centre, gap 12px, padding 6px 12px, min-height 56px, width 100%, text-align left, `:active` opacity .75. Active (keyboard) row keeps a subtle bg (`bg-[#ffffff0f]`).
   - Left thumb: 44x44px, flex none. Person and organiser = round (50%) with photo if `imageUrl` (use `optimizedImageUrl(url, 96)`), else the first letter, weight 800, white, on a gradient/solid fill from the existing `KIND_ICON` fallback; events and venues = border-radius 8px (events) with photo, else icon in `#2a323e` with colour #b4bbc6. Keep `NationalityFlag` on people as today.
   - Title: block, 15px, weight 700, line-height 1.25, colour #f5f0fa; the matched part via existing `highlight(r.title, term)` but the match colour must be gold #ffa800 with no background (check `./highlight` output; if it uses a light-palette class, wrap with a `[&_mark]:bg-transparent [&_mark]:text-[#ffa800]` selector rather than editing highlight.tsx).
   - Subtitle: 12px, colour #b4bbc6, truncate. Drop the right-hand KIND label for people only as today; for other kinds keep the small uppercase kind label in #b4bbc6.
5. Empty typing result (`flatRows.length === 0 && !isLoading`): dark empty state (mockup `.empty`): padding 28px 20px, centred, colour #b4bbc6; bold line `Nothing found for &ldquo;<q>&rdquo;` colour #f5f0fa 16px margin-bottom 4px; small line "Check the spelling, try fewer letters, or press Enter to search all." Never a dead end: the "Search all for" row stays above it.
6. Loading (`isLoading`, no rows yet): keep "Search all for" row only; spinner already in the box. No skeleton.
7. Colours: only #1c2430 page, #141a22 card, #2a323e field, #f5f0fa text, #b4bbc6 muted, #ffa800 gold, line #ffffff1f. No new colours. Use px sizes, NOT rem (site html font-size is ~13.5px on phones). Punctuation in JSX via entities (&mdash; &hellip; &rsquo; &ldquo; &rdquo;).
8. Tap targets 44px minimum on every button. Scroll container keeps `pb-[env(safe-area-inset-bottom)]`. Pointer-down on rows must NOT close the keyboard early: `onPointerDown`/`onMouseDown` preventDefault on the list wrapper as the Recent list does.

## Situations (each needs a test in the new file)
typing with results in 3 groups / typing with one group only / no match (empty state + Search-all row present) / loading with no rows / person without photo (letter fallback) / event without photo (icon fallback) / tap a row calls the same goTo (navigates, recent saved) / ArrowDown + Enter picks a row / Enter on the Search-all row still goes to /city/<slug>/search?q= / flag searchExplore OFF: old light `body` unchanged / desktop (not mobile): unchanged / clearing the text returns to the Explore page or Recent list as today.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. Also do not touch ExplorePanel, the Recent list, `usePublicSearch`, `searchRpc`, the history/back logic, or add any flag. Files over 2 KB: scripts/safe-edit.py / safe-write.py. Run `npm run test:unit` (search tests), `npm run lint`, `npx tsc --noEmit`: green before push.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. End your report with "situations tested N of 12" and list any not done. Flag stays as is (already ON); the PR is a screen change, so it needs the owner's 390x844 walk against the mockup before merge.
