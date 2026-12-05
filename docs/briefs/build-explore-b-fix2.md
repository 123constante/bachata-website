Branch: claude/build-explore-b
Size: 2 files, 40 lines
Brief-version: 1
Model: sonnet

# Explore slice B fix round 2: re-review of PR 2882 at 8d05413 found one blocker. Same branch, PR 2882 stays.

Design: locked prototype docs/design/search-prototype-v6.html.md (no visual change this round). Read `src/components/search/SearchOverlay.tsx` (popstate handler ~line 137) first.

## Fixes (nothing else)
1. BLOCKER: the popstate handler's new `focusedRef.current || qRef.current` branch runs for the desktop navV2 overlay (flag live in prod), changing its Back behaviour. Gate it on explore being on and phone: `(exploreViewRef.current === 'results' || (exploreOnRef.current && (focusedRef.current || qRef.current)))`, with an `exploreOnRef` kept in sync each render like focusedRef/qRef (use the same boolean that gates the Recent list: phone AND exploreOn). Desktop / navV2-only behaviour must be exactly as on main.
2. Back arrow aria-label: when `focused || q` use "Clear search" ... NO: keep the existing label (owner tests rely on it); skip this nit.
3. Tests (searchRecent.test.tsx): (a) phone Back via `window.dispatchEvent(new PopStateEvent('popstate'))` while Recent shows, and with text typed: overlay stays open (onClose not called), text cleared, Explore visible; a second popstate closes. (b) navV2-only overlay (explore flag off): popstate with text typed closes on the FIRST Back, as on main.

## Out of scope
All nits. No new colours or sizes. HTML entities not raw Unicode in JSX.

Done sentence: pushed commit on claude/build-explore-b, unit tests green, subject ends `[worker-done <ticket>]`.
