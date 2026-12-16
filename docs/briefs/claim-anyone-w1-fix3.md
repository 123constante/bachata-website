# Claim anyone W1 fix round 3 (test type error on PR #3352)

Brief-version: 2
Branch: claude/claim-anyone-screen
Fix-of: #3352
Size: 1 file, ~5 lines
Model: sonnet (test-only type fix)
Design: none (ci)

## Goal
PR #3352 CI is green but the merge is held by the typecheck ratchet: TS2322 ('string' is not assignable to 'ClaimRole') in the claim screen test. Test-only fix. No app code, no behaviour change.

## What main lacks
- changes: typed role lists on the test fixtures -- grep: as ClaimRole

## Files
1. `src/modules/teacher-claim/__tests__/ClaimAnyonePage.test.tsx`

## Fixes
1. Import `type ClaimRole` from `../claimAnyoneApi` and type the `roles` arrays of the `LOBO` and `ARIF` consts as `ClaimRole[]`. If the compiler still reports TS2322 elsewhere in this file, fix that the same way. Do not use `any`, do not remove or weaken a test, do not touch the ratchet baseline.

## Done
The typecheck ratchet (see `package.json` and `.github/workflows`) passes and `npx vitest run src/modules/teacher-claim` is clean. Push to claude/claim-anyone-screen, do not merge.
