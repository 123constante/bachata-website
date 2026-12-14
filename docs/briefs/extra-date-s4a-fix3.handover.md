# Extra date S4a fix 3 handover

Done (branch claude/extra-date-s4a-list, PR #3178, flag organiserExtraDate):
- Bug 1 / r3 B1: the All dates list no longer touches history itself. In `EditorV2.tsx` the router owns it: opening pushes one entry marked `state.datesPage`; Back or the "Back" link pops it (`navigate(-1)`); a pick replaces it (drops the state, sets `night=`); "+ Add a date" replaces it and opens the form (no delayed `history.back()`). `DatesSheet.tsx` lost its pushState/popstate effect. Flag off: plain state as before.
- Bug 2 / 3 / font / specificity: `datesSheet.css` end block, selectors `.ev2-sheet.ds-page.ev2-sheet-page ...` (one extra class): panel children `flex-shrink: 0`, Inter Variable on panel and body, buttons `inherit`, weights 700 / 600.
- Tests: `__tests__/datesPick.router.test.tsx` (BrowserRouter, real EditorV2, real add form): pick, phone Back, Back link, Add a date, Show more, no reopen after pick. Two old DatesSheet tests that asserted the removed behaviour were updated or removed.

Checks: `vitest src/modules/organiser/p3/v2` 99 files pass; `npm run typecheck`: 0 errors in p3/v2 files; check:mojibake clean.

Not verified:
- The pick test does NOT fail on the old head in jsdom (all 6 pass there too): the old failure was not reproduced in jsdom, only reported on the deployed preview.
- No 390x844 browser walk and no preview check of the header height, weights or font.
- PR body not edited (gh stalls); pre-ship and other CI jobs not run locally.
