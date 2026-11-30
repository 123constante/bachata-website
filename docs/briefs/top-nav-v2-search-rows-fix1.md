# Brief: top nav v2 W3 fix1 -- review r1 BLOCK fixes on PR #2567 (navV2 off)

Branch: claude/top-nav-v2-search-rows (EXISTING branch of open PR #2567, head 415730924bae27a77a1b08b5ffe4076c6fa8a8ed). Push follow-up commits to it; do NOT open a new PR.
Lane: careful, Sonnet. Repo 123constante/bachata-website.
Size: 4 files, 150 lines (DiscoveryRows.tsx, SearchOverlay.tsx, SearchOverlayNavV2.test.tsx, new HeaderSearch navV2 test)
Brief-version: 1

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-search-rows && git show FETCH_HEAD:docs/briefs/top-nav-v2-search-rows-fix1.md`.
The review: `git fetch origin claude/review-2567-r1 && git show FETCH_HEAD:docs/review/2567-r1.md` (read it in full).
The original build brief (still the spec): `git show FETCH_HEAD:docs/briefs/top-nav-v2-search-rows.md` after fetching brief/top-nav-v2-search-rows.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).
Start: `git fetch origin claude/top-nav-v2-search-rows && git checkout -B claude/top-nav-v2-search-rows origin/claude/top-nav-v2-search-rows`. Merge origin/main in if it conflicts (it should not).

## Goal
Design: owner-approved mockup v6 (unchanged by this fix): https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs
Fix every finding in docs/review/2567-r1.md F1-F8 so the re-review can PASS. Flag OFF must stay byte-for-byte today's behaviour.

## What to change
1. F1 (BLOCK): a tap on a discovery row (person or event) must REPLACE the overlay's history entry, never push on top of it. Pressing Back on the person/event page must go to the page the user was on before opening search, in ONE press. Either give both row `<Link>`s in `src/components/search/DiscoveryRows.tsx` `replace`, or route them through `go()` in SearchOverlay.tsx. Make sure the overlay's own pushed entry (`{searchOverlay:true}`) is the one replaced (do not call history.back() and then navigate, which races).
2. F2: the test named "row tap ... navigates with replace" must actually tap a person row and an event row under a real router history (MemoryRouter with initialEntries + a location probe, or BrowserRouter in jsdom) and assert: landed on `/people/<id>` / `/event/<id>`, overlay closed, and history length did NOT grow by a dead step (one Back returns to the start page). Run it against the CURRENT head first and confirm it FAILS there (write that in the PR body).
3. F3: new test for HeaderSearch: navV2 on + phone (mock useIsMobile true) = input NOT focused after expand; navV2 on + computer = focused; navV2 off = today's behaviour (focused) on both.
4. F4: in `dismiss` (SearchOverlay.tsx ~90-93) set `ownEntry.current = false` (or a pending flag) BEFORE calling `history.back()`, so a second X tap / backdrop mousedown before popstate cannot step back twice. Test: two fast X clicks call history.back once.
5. F5: if `open` goes false by any other path while `ownEntry.current` is true, remove the pushed entry (history.back() once) instead of leaving it. Guard so it never double-backs with F4.
6. F6: push `{ ...window.history.state, searchOverlay: true }` (keep React Router's idx/key/usr) instead of a bare object. In the browser walk, open search then press Back and check the network panel shows no route-loader refetch; write the result in the PR body.
7. F7: the "hint stops after typing" test must observe the stop (fake timers: type, advance 10 s, the placeholder does not change; or spy on clearInterval).
8. F8: remove the dead `if (!skipFocus)` branch in the flag-off DiscoveryPanel path (SearchOverlay.tsx ~262) or comment why it stays; behaviour with flag off unchanged.
9. Pre-existing (same file, cheap): the close X button is h-8 w-8 (about 27 px on phones). With navV2 ON only, make its tap area at least 44 px using explicit px (e.g. `h-[44px] w-[44px]`); the root font is about 13.5 px on phones, so rem sizes render small. Flag off: unchanged.
F9 is accepted as is (no change).

## Checks before done
- `npx vitest run src/components/search` and the GlobalHeader* tests green.
- `npx tsc --noEmit -p .`: 0 errors in touched files.
- `npm run check:mojibake`.
- Browser walk 390x844 with navV2 ON (VITE_ENABLE_NAV_V2=true locally): open search, tap a person row, press Back once = back on the start page with search closed; same for an event row (Ritmo festival row too); X twice fast stays on the page; Back from open search closes it only.
- Update the PR #2567 body: add a "fix1" line listing F1-F8 + X size, keep the Verified on real data / Phone QA label lines valid (run both body check scripts).

## Done signal
Last commit subject ends with the worker-done ticket marker given in your prompt.
