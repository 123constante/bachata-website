Size: 3 files, 50 lines
Design: organiser-mockups/new-night.html (frozen, owner-approved "build this"); values are pasted below because the worker cannot open it.

# Flyer reader: the "Read from your flyer" line, and 2 to 4 week repeats in the header

Repo 123constante/bachata-website, base main at 8a334b7ea or later. All paths under `src/modules/organiser/p3/new/`.
Flags stay off. No new server command. Px only, never rem. HTML entities in JSX. Edit with scripts/safe-edit.py.
Never run `gh api`. Read this brief with `git fetch origin brief/mcr-flyer-note && git show FETCH_HEAD:docs/briefs/mcr-flyer-note.md`.

## Inventory first
Write INVENTORY.md in the PR body: every item below marked done / already matching / not done, with a coverage count (X of Y).

## Files
`NewNightPage.tsx`, `newNight.css`, `__tests__/newNightFlyer.test.tsx`.

## 1. The flyer line
When the page holds a flyer handoff (`handoff` is not null) show one line `Read from your flyer. Please check.`
- Place: directly under `.nn-nav`, above `.nn-head`. Show it whether or not `handoff.notes` is empty. The existing `nn-flyer-notes` block stays as it is.
- Class `nn-flyer-line`, `data-testid="nn-flyer-line"`. CSS: `display: block; margin: 0 0 12px; padding: 10px 12px; border-radius: 12px; background: rgb(230, 244, 234); color: rgb(23, 113, 58); font-size: 15px; line-height: 20.25px; font-weight: 600; text-align: start;`
- No handoff (typed event, flyer flag off, after a reload) = no line. A global element rule must not override these values.

## 2. Header date for repeats every 2, 3 or 4 weeks or months
`headDate` ignores `live.repeat.interval`, so an every-2-weeks event reads `Every Friday`. That is wrong.
- interval 1: unchanged.
- weekly, interval N > 1: header `Every N weeks`. Line under the name: `Fridays. From Sat 19 Dec` style: the plural weekday when there is one repeat day, short names joined like `weeklyLabel` does (`Tue and Thu`) when there are several.
- monthly, interval N > 1: header `Every N months`; line under the name unchanged (`From ...`).
The Date row lower down is unchanged.

## Tests
Add to `__tests__/newNightFlyer.test.tsx`: line shown with a handoff (also with empty notes); absent without a handoff; header and under-name line for weekly interval 1, weekly interval 2 (one day and two days), monthly interval 2.

## Done
tsc and unit tests pass in CI; PR body has "Verified on real data" and "Phone QA" filled honestly. Stop and report rather than exceed 4 files.
