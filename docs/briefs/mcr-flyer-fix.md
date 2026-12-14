Size: 3 files, 60 lines
Design: organiser-mockups/new-night.html (frozen, owner-approved "build this"); values are pasted below because the worker cannot open it.

# Flyer reader fix: header date and reading title (screen flyer-reader)

Repo 123constante/bachata-website, base main at 730100a26 or later. All paths under `src/modules/organiser/p3/new/`.
Flags stay off. No new server command. Px only, never rem. HTML entities in JSX. Edit with scripts/safe-edit.py.
Never run `gh api`. Read this brief with `git fetch origin brief/mcr-flyer-fix && git show FETCH_HEAD:docs/briefs/mcr-flyer-fix.md`.

## Inventory first
Write INVENTORY.md in the PR body: every item below marked done / already matching / not done, with a coverage count (X of Y).

## Files
`NewNightPage.tsx`, `newNight.css`, `__tests__/newNightFlyer.test.tsx`. NewNightPage is shared by both flag states only if it renders there: check, and keep flags-off output unchanged.

## 1. Header date (the `nn-date` button only)
Today it shows `fullDate(...)` ("Saturday 19 December"). The mockup shows:
- one-off event: short form `Sat 19 Dec` (3-letter weekday, day, 3-letter month; add the year, ` 2027`, only when it is not this year, same rule as fullDate);
- weekly repeat: `Every Friday` (full weekday of the first date);
- monthly repeat: `Every month`;
- picked dates (`other_dates`): short form of the first date;
- no date: `Pick a date` (unchanged).
Use WEEKDAY_NAMES / MONTH_NAMES from `../../shared/dateWords`. Take the repeat frequency from the draft being shown, not from the route.

## 2. Line under the name
Below the name button, centred, 12px, line-height 16.2px, colour rgb(107,95,87), not a button:
- weekly or monthly with a date: `From Sat 19 Dec` (same short form);
- picked dates: `More dates to pick` only while no extra date is picked, otherwise nothing;
- one-off or no date: nothing.
The Date row lower down keeps `fullDate` exactly as it is.

## 3. Reading title letter spacing
`.nn-reading-t` is an h1, so the global `h1 { letter-spacing: -0.04em }` in src/index.css reaches it. The mockup has `letter-spacing: normal`. Set it on `.nn-reading-t`. Also check `font-size`, `line-height` (31.05px) and `font-weight` (700) are not overridden by the global h1 rule.

## Tests
Add to `__tests__/newNightFlyer.test.tsx`: header text for one-off, weekly, monthly, picked dates and no date; the under-name line for each; Date row still full. Also one test that onCreated records the flyer save once and then forgets it (missing from the last round). Fix any existing test that asserted the long header date.

## Done
tsc and unit tests pass in CI; PR body has "Verified on real data" and "Phone QA" filled honestly. Stop and report rather than exceed 4 files.
