Branch: claude/hunt-fu3
Size: 6 files, 80 lines
Brief-version: 2

# WEBSITE: three follow-ups from the 2026-12-26 bug hunt reviews

1. **A cancelled or edited date past the repeat end can come back on save.** In `src/modules/organiser/p3/new/useCreateSave.ts` (about line 427) `dateStays` is called without `pastEnd`. Read `dateStays` and its other callers, write a failing test first, then pass what the other callers pass. If the test shows no date can come back, change nothing and say so in the PR body.
2. **Three promo refusals show a misleading line.** `outside_sales_window`, `night_ended` and `night_cancelled` have no entry in `PROMO_REASON_COPY` (`src/modules/tickets/promo.ts`), so the buyer is told to remove the code, which does not help. Read the live `ticket_promo_basket_preview_v1` definition (SELECT only) and add short British wording for those it can return.
3. **Missing test line.** In `kindKeep.test.tsx` (about line 460) the test does not prove the new `setGuard` line: also assert the step is 1 and `guards()` is 1. Test only.

No layout or style change.

## What main lacks
- added: wording for an ended night -- grep: night_ended in src/modules/tickets/promo.ts

## Files
- `src/modules/organiser/p3/new/useCreateSave.ts` and its test
- `src/modules/tickets/promo.ts` and `src/modules/tickets/__tests__/pickerPromo.test.ts`
- `kindKeep.test.tsx` (find the real path)

## Six situations
- Signed out: organiser screens are not reachable; ticket wording is the same for all.
- No signal: unchanged; typed input is kept.
- Reload or Back: unchanged.
- Second save: a second save must not bring a removed date back.
- Account type: no difference.
- Off or not loaded: unchanged.
