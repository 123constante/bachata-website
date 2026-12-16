# Claim anyone W1 fix round 2 (second review of PR #3352)

Brief-version: 2
Branch: claude/claim-anyone-screen
Fix-of: #3352
Size: 3 files, ~60 lines
Model: opus (claim and sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
Fix the blocker and the major finding in docs/review/3352-r2.md (branch claude/review-3352-r2). Switch off stays exactly as today.

## What main lacks
- changes: own used link without an email-code session -- grep: claim-unproven

## Files
1. `src/modules/organiser/home/__tests__/Door.test.tsx`
2. `src/modules/teacher-claim/ClaimAnyonePage.tsx`
3. `src/modules/teacher-claim/__tests__/ClaimAnyonePage.test.tsx`

## Fixes
1. Door.test.tsx pins a sha256 of EmailCodeProof.tsx, which this branch changed on purpose (opt-in `look` prop). Re-pin the hash and extend the comment to name this change. Do not weaken the test.
2. Own used link: when redeem answers `email_unproven`, show the existing "Check your email" screen (not "Link not working") and retry after the code is proven, ending in the person's area. Note that the `usedByMe` and `peek.status !== 'open'` returns come before the existing `email_unproven` branch. Add a test.

## Done
`npx vitest run src/modules/teacher-claim src/modules/organiser` and `npx tsc --noEmit` clean for branch files. Push to claude/claim-anyone-screen, do not merge.
