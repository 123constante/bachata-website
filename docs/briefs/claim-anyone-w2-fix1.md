# Claim anyone W2 fix round 1 (review of PR #3354)

Brief-version: 2
Branch: claude/claim-anyone-signup
Fix-of: #3354
Size: 4 files, ~150 lines
Model: opus (sign-up and sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
Fix findings 1-4 in docs/review/3354-r1.md (branch claude/review-3354-r1). Switch off stays exactly as today.

## What main lacks
- changes: claim roles survive stored roles, reload and early taps -- grep: claimRolesTouched

## Files
1. `src/pages/Auth.tsx`
2. `src/lib/auth-otp-routing.ts`
3. `src/lib/__tests__/auth-claim-roles.test.ts`
4. `src/pages/__tests__/AuthClaimSignup.test.tsx` (new; if a suitable test file exists, use it instead)

## Fixes
1. Arriving from a claim link with a role already stored on the phone: "What do you do?" is still shown with the claim roles ticked. Send cannot store a role set before the peek has answered.
2. A person's unticks survive reload and remount: a role they unticked is never re-added.
3. A tick made while the peek is loading does not discard the claim roles: the result is claim roles plus what the person ticked, minus what they unticked.
4. A test mounts Auth with the switch on for each fix, and covers the "Already listed?" skip in AuthCallback.

## Done
`npx vitest run src/lib src/pages` and `npx tsc --noEmit` clean for branch files. Push to claude/claim-anyone-signup, do not merge. Also fill the PR body from docs/handover/claim-anyone-w2.md if you can; if not, say so.
