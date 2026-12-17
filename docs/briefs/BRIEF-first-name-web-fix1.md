# Fix round 1: red checks on website PR #3477 (P497)

Size: 6 files, 30 lines
Brief-version: 2
Design: none (no layout change)
Model: sonnet

Branch: `claude/first-name-letter-signup` (existing PR #3477; push to it; do not merge).
Never run `gh api`.

## Files
- `src/modules/dancer-app/firstNameRule.ts`
- `src/pages/Auth.tsx`
- `src/modules/dancer-app/screens/onboarding/steps.tsx`
- `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
- `src/modules/dancer-app/screens/onboarding/neon/NeonAuthSteps.tsx`
- `tests/client/firstNameLetter.test.tsx`

## What main lacks
- changes: the first-name rule lives in the dancer-app module -- grep: First name needs at least one letter

## Inventory first
Before building, write `INVENTORY.md` (not committed to main): every state of the first-name field on the four
screens with file:line and any GAPs, ending with a coverage count. No state changes in this round, so take the
first round's inventory (see the handover) and confirm it still holds.

## Fix
1. `dancer-area-isolation` is red: `src/lib/firstNameRule.ts` is outside `src/modules/dancer-app/` and is not a seam.
   Move it to `src/modules/dancer-app/firstNameRule.ts` (`git mv`). Update the imports in `Auth.tsx` (already a seam),
   the three onboarding files and the test. Do not edit the isolation allow-list.
2. `knip` is red: `firstNameHasLetter` is an unused export. Remove the `export` keyword.
3. Run `node scripts/check-dancer-area-isolation.mjs`, `node scripts/check-knip.mjs` and the new test.
   Also run every other CI job step that applies to these files. Say what you ran in the handover.

The `gate` check needs a review label: not yours.
