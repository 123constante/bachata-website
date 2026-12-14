ev-dates strip: a re-render must not undo a hand scroll
Branch: claude/ev-dates-scroll
Size: 2 files, 60 lines
Brief-version: 2
Design: frozen mockup `plans/organiser-mockups/night-timeline.html`; no visual change (first-load position stays exactly as today).

## INVENTORY.md step (first)
Before editing, list in your notes every state that renders the date strip (file:line): series chip, chip switch, Finished chip, past tiles, no today tile. Put the list in the last commit message body and end with a coverage count "N of N covered". No INVENTORY.md file in the diff.

# Date strip keeps the position the organiser scrolled to

In `src/modules/organiser/p3/r4/R4EventsMatch.tsx` the `useLayoutEffect` on `datesRef` has no dependency list. It sets `scrollLeft` on every re-render, so any re-render (sheet opening, data refresh, toast) throws away a hand-scrolled date strip.

## What main lacks
- fixes: the strip scroll position survives a re-render with the same dates -- grep: stripKey in src/modules/organiser/p3/r4/R4EventsMatch.tsx

## Files
- `src/modules/organiser/p3/r4/R4EventsMatch.tsx`
- `src/modules/organiser/p3/r4/__tests__/datesStrip.scroll.test.tsx`

## What to build
1. Set the start position only when the strip is new: a new strip element, another event chip, or a changed set of date tiles (dates or their links). Keep it a layout effect, keep the current offset formula.
2. A re-render with the same strip and the same tiles leaves `scrollLeft` alone.
3. Switching to another chip and back sets the start position again, also when both events have the same dates.

## Checklist
Done when:
- New tests: (a) scroll by hand, force a re-render with the same dates, `scrollLeft` is unchanged (fails on current main); (b) dates change, start position is applied again. The three existing tests still pass unchanged.
- PR body has "## Verified" and "## Not verified".
- tsc and vitest for the changed files pass. Push once. Never merge, approve or apply. Stop after the push and report.
- Never run `gh api` (it hangs on a permission prompt in this repo); read this brief with `git fetch origin <brief-branch>` then `git show FETCH_HEAD:<path>`.
