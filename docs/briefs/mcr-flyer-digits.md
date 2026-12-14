Size: 3 files, 30 lines
Design: organiser-mockups/new-night.html (frozen, owner-approved "build this"); values are pasted below because the worker cannot open it.

# New event page: proportional digits, and name every repeat weekday (screen flyer-reader)

Repo 123constante/bachata-website, base main at e7ccf7b58 or later. All paths under `src/modules/organiser/p3/new/`.
Flags stay off. No new server command. Px only, never rem. HTML entities in JSX. Edit with scripts/safe-edit.py.
Never run `gh api`. Read this brief with `git fetch origin brief/mcr-flyer-digits && git show FETCH_HEAD:docs/briefs/mcr-flyer-digits.md`.

## Inventory first
Write INVENTORY.md in the PR body: every item below marked done / already matching / not done, with a coverage count (X of Y).

## Files
`newNight.css`, `NewNightPage.tsx`, `__tests__/newNightFlyer.test.tsx`.

## 1. Digits are too wide
The page sits inside `.r4-look`, which sets `font-variant-numeric: tabular-nums` (`../r4/r4.css`). The mockup uses normal digits.
In `newNight.css` add `font-variant-numeric: normal;` to the `.nn-root` rule, the `.nn-reading` rule, and a `.nns-root` rule (the sheets of this page). Do not touch r4.css.

## 2. "Every <weekday>" names only one weekday
A weekly draft can repeat on several weekdays (`repeat.weekdays`, same numbering as `weekdayOf` in `model.ts`), but the header shows only the weekday of the first date.
- one weekday: `Every Friday` (unchanged);
- two: `Every Tuesday and Thursday`;
- three or more: `Every Monday, Tuesday and Thursday`.
Order them Monday first. Fall back to the first date's weekday when `weekdays` is empty. The `.nn-dt` button has a fixed 31px height and 23px text: when the label has 2+ weekdays, use short names (`Every Tue and Thu`) and check it fits one line at 390px with seven days (`Every day` for all seven).

## Tests
Add to `__tests__/newNightFlyer.test.tsx`: header text for two, three and seven weekdays. Clear `window.dataLayer` before the test that counts `flyer_read_saved`.

## Done
tsc and unit tests pass in CI; PR body has "Verified on real data" and "Phone QA" filled honestly. Stop and report rather than exceed 4 files.
