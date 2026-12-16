# Claim anyone W2: sign-up ticks the person's own roles

Brief-version: 2
Branch: claude/claim-anyone-signup
Size: 4 files, ~150 lines
Model: opus (sign-up and stored roles)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen; the sign-up screen itself does not change, only which boxes start ticked)

## Goal
With `CLAIM_ANYONE_ENABLED` on, a sign-up returning to /claim/teacher-link/<token> starts with the profile's own roles ticked (from `peekClaimLink(token).roles`), not always Teacher. Off: exactly today, including the TEACHER_CLAIM_SIGNUP_ENABLED behaviour.
Read first (branch claude/claim-anyone-web, via gh api): `plans/FEATURE-claim-anyone.md`. Foundation already on main: `src/modules/teacher-claim/claimAnyoneApi.ts` and `claimAnyoneFlag.ts`.

## What main lacks
- new: sign-up from a claim link always ticks Teacher -- grep: withClaimRoles

## Inventory first
Write INVENTORY.md listing each case below, and report the coverage count in the PR body. Do not commit it.

## Files

Only these:
1. `src/lib/auth-otp-routing.ts`: helper `withClaimRoles(roles, claimRoles)` (teaching->teacher, djing->dj, dancing->dancer; union with the current default, screen order) and a small token reader for the claim returnTo.
2. `src/pages/Auth.tsx` (near the rolesDraft state, ~line 204): switch on = peek, then tick once; never overwrite ticks the person already changed; Continue must not be pressed through with stale ticks while the peek is loading (hold the step's preselect, not the person). Peek failure or non-open link = default Dancer only.
3. `src/pages/AuthCallback.tsx` (~line 265): skip the "Already listed?" step for a claim-link sign-up when this switch is on too.
4. A test file under `src/lib/__tests__/` or beside the existing auth tests.
Change nothing else in sign-in: another job holds these files after you.

## Test cases
DJ-only profile: Teacher not ticked, DJ and Dancer ticked. All three roles ticked. Peek error: Dancer only. Person unticks before peek returns: their choice stays. Switch off: unchanged output. Non-claim returnTo: no peek call.

## Done
`npx vitest run` on the touched test files and `npm run lint` green; one PR, do not merge. Risk line: `risky (sign-up), behind VITE_ENABLE_CLAIM_ANYONE off`.
