# Handover: extra date S4a fix 2 (All dates full page)

Flag `organiserExtraDate` on only; flag off renders the old bottom sheet (tested).

Done
- `V2Sheet` got an opt-in `page` prop (no scrim, no grab, "‹ Back" link left, centred title). Other sheets unchanged.
- `DatesSheet` flag-on branch uses `page`; the bordered `card` is gone, rows are flush with separator lines only.
- The phone Back button closes it: one history entry is pushed while open, `popstate` closes; a normal close pops the entry.
- `datesSheet.css`: Inter Variable, weights from frames 28/30/33 (dates 600, add 700, Show more 600, pill 700), hint margin 6px 0 10px, `.x-pill` letter-spacing normal and own font.
- Tests in `datesSheetExtra.test.tsx`: page markup, Back link, popstate, flag-off unchanged.

Frames 30 and 33: same page; empty line and add button / disabled add with the reason come from existing logic. Frames 31 and 32 (loading, did not load): not applicable, the list renders from already-loaded `dates` and has no loading or error state.

Checks: vitest `src/modules/organiser/p3/v2` 98 files pass; tsc shows no errors in touched files.

Not verified: no 390x844 render compared with frame 28 (no browser walk in this run); real-data shape survey not done. Do this before merge. The history entry approach should be checked on a phone with the router.
