# Brief: ev-d r2 B, fixtures and taps for date-saved and undone
Brief-version: 1
Branch: claude/ev-d-r2b
Lane: normal, Sonnet.

Size: 4 files, 180 lines
Design: frozen spec `docs/briefs/ev-d-r2-spec/ev-d-date-saved.json` and `ev-d-undone.json` on branch brief/ev-d-r2b (`git fetch origin brief/ev-d-r2b && git show FETCH_HEAD:docs/briefs/ev-d-r2-spec/ev-d-undone.json`). Grep, do not read whole.

## Inventory first
Write INVENTORY.md coverage into the PR text: both cases below, "n of 2 covered".

## Goal
Two fixture cases do not show what the frozen frame shows. The app code is right. Fix the fixture so the case is reached by the same taps a person makes.

## 1. ev-d-date-saved (10% off)
The frame shows the "Saved." note on the one-date page. eventDatesTaps.json has `[]`, so nothing is saved. Make the case: tap the later tile, tap `nb-fact-date`, set `#w-date` to the date the frame shows afterwards, tap `.fd-sheet .fd-main` (see the ev-d-date-empty taps for the form). The fixture must answer that save as success and then return the new date, so SavedNote (v2/NightBody.tsx) shows and the page matches the frame. Nothing may reach a real server.

## 2. ev-d-undone (19% off)
The frame shows "Fri 11 Dec is the same as every Friday again." The fixture seeds the already-undone state, so that note never shows. Seed the CHANGED state (same as ev-d-undo-ask), answer the undo write and the reads after it with the undone state, and set the taps to: the 11 Dec tile, `[data-testid="nc-link"]`, then the "Undo my changes" button.

## Files (max 4), all under src/modules/organiser/p3/r4/__fixtures__/
- eventDatesFixture.ts
- eventDatesTaps.json
- eventFixture.tsx, only if the fake client there must answer a write
- __tests__/eventDatesFixture.test.tsx

## Tests
For each case run its taps from the JSON file and assert the note text is on screen. Each assertion must fail if the fixture change is undone.

## Do NOT touch
Any app code outside r4/__fixtures__/ (another worker owns the CSS in v2/). No other fixture case may change.

## Done when
CI is green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply.
Read this brief with `git fetch origin brief/ev-d-r2b && git show FETCH_HEAD:docs/briefs/ev-d-r2-b.md`. Never run `gh api`.

## Verified on real data
- Shapes surveyed: fixtures only (test data change; no query or screen change).
