# Claim anyone W1 fix round 1 (review of PR #3352)

Brief-version: 2
Branch: claude/claim-anyone-screen
Fix-of: #3352
Size: 4 files, ~150 lines
Model: opus (claim and sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
Fix the three major findings in docs/review/3352-r1.md (branch claude/review-3352-r1) before `VITE_ENABLE_CLAIM_ANYONE` is turned on. Switch off stays exactly as today.

## What main lacks
- changes: claim screen retry, redirect and code screens -- grep: codeProofPlain

## Files
1. `src/modules/teacher-claim/ClaimAnyonePage.tsx`
2. `src/modules/teacher-claim/__tests__/ClaimAnyonePage.test.tsx`
3. `src/modules/organiser/shared/components/EmailCodeProof.tsx` (opt-in variant only)
4. `src/modules/organiser/shared/__tests__/EmailCodeProof.test.tsx`

## Fixes
1. Own used link: when the redeem call throws (network or server error), show the same retryable error state as the `net` screen, not "Link not working". "Link not working" only for a real refusal answer. Update the test that locks in the old behaviour.
2. The redirect to the area page after a claim uses `navigate(..., { replace: true })`, so Back does not redeem again.
3. The code screens must match `plans/spec-claim/proof.md`, `code.md`, `sendfail.md`, `badcode.md`, `checkerr.md`, `checking.md`, `busy.md` where present (branch claude/claim-anyone-web): text sizes, full-width input, bordered Resend button, no extra mail icon. Add an optional prop to EmailCodeProof used only by ClaimAnyonePage. Every other caller renders byte-for-byte the same markup.
4. After a successful redeem, invalidate cached reads so the area page is not stale.

## Done
`npx vitest run src/modules/teacher-claim src/modules/organiser` and `npx tsc --noEmit` clean for branch files. Each fix has a test. Push to claude/claim-anyone-screen, do not merge. Report in the commit body what was walked at 390x844 and any spec line that still differs.
