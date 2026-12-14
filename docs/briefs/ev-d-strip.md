# Brief: ev-d-strip (date strip starts where the picture does)
Brief-version: 1
Branch: claude/ev-d-strip (new, from origin/main)
Lane: normal, Sonnet.

Size: 2 files, 40 lines
Design: owner-frozen mockup frames ev-d-list, ev-d-past-date (night-timeline.html): the first coming date tile starts 62px from the left edge of the screen.

## Inventory first
Before editing, list in your report (INVENTORY.md is not committed) the strip states with coverage N/N: no past tile; one past tile; several past tiles; Finished chip (all tiles old).

## Cause
`src/modules/organiser/p3/r4/R4EventsMatch.tsx`, the `useLayoutEffect` on `datesRef` (about line 92): `el.scrollLeft = Math.max(0, t.offsetLeft - 62)`. `offsetLeft` is measured from the nearest positioned ancestor, not from the strip, so on the real page the strip scrolls about 27px too far.

## Change
Measure from the first tile in the strip, as the mockup does:
- `first` = `el.querySelector('[data-testid="r4me-tile"]')` (old tiles included).
- `el.scrollLeft = Math.max(0, t.offsetLeft - first.offsetLeft - 46)` (46 = 62 minus the 16px page padding).
- Keep the no-`t` case unchanged (no scroll set). Update the comment above the effect to say this.

## Tests
In `src/modules/organiser/p3/r4/__tests__/` (existing matchStates.partB.flag.test.tsx or a small new file): stub `offsetLeft` so that every offset includes a non-zero parent offset (for example 40). One past tile 108px before today's gives scrollLeft 62; no past tile gives 0. The test must fail on the unfixed code.

## Done when
CI green apart from the review label. One PR titled "ev-d strip: today's date tile starts where the picture does (flag organiserMatchEventPage)", flag stays off. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply. Never run `gh api`. Do not edit any other file.

## Verified on real data
- Shapes surveyed: none needed (no query or payload change; scroll position only).
