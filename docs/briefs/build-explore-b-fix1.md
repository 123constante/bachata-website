Branch: claude/build-explore-b
Size: 3 files, 60 lines
Brief-version: 1
Model: sonnet

# Explore slice B fix round 1: review of PR 2882 FAILED on 3 points. Fix only these. Same branch (push to claude/build-explore-b, PR 2882 stays).

Design: locked prototype docs/design/search-prototype-v6.html.md (mockup, no visual change in this round). Read first: the brief `docs/briefs/build-explore-b.md` (on origin/brief/build-explore-b) and `src/components/search/SearchOverlay.tsx` around lines 310-380.

## Fixes (nothing else)
1. Clear X in the search box (SearchOverlay.tsx ~347): tapping it blurs the input so the keyboard drops then reopens. Add `onPointerDown={(e) => e.preventDefault()}` and `onMouseDown={(e) => e.preventDefault()}` to that button; keep focus (drop the refocus call if it is then redundant).
2. Recent list wrapper (~364): has only `onPointerDown` preventDefault. Add `onMouseDown={(e) => e.preventDefault()}` on the same div (Chrome moves focus on mousedown), so tapping a row X / Clear all never blurs and the list never vanishes before the click lands. Also move `active:opacity-75` (~377) from the wrapper div onto the row `<button>` only.
3. Back arrow while Recent list shows (`exploreBack`, ~317/321): currently blurs, then sees the filters view and closes the whole overlay. Required: if `focused || q` then clear text, blur, show Explore, return early (do not dismiss). Give the back button `onMouseDown` preventDefault so `focused` is still true when it runs. Phone hardware Back (`onPop`): same rule, step back from Recent/typed text to Explore before closing.
4. Delete `docs/handover/build-explore-b.md` from the branch.

## Tests (add to searchRecent.test.tsx)
- `fireEvent.mouseDown` and `fireEvent.pointerDown` on the list, on a row X, and on the clear X each return false (default prevented); after the X tap `document.activeElement` is still the input.
- Back while Recent shows: overlay stays open, text cleared, input blurred, Explore visible with picks kept.
- Back with Explore showing and no text still closes the overlay (unchanged).

## Out of scope
Everything else (typing rows, Enter grid, nits listed in the PR). No new colours or sizes. Flag-off paths untouched. HTML entities not raw Unicode in JSX.

Done sentence: pushed commit on claude/build-explore-b, unit tests green, subject ends `[worker-done <ticket>]`.
