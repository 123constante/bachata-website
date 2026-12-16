# Claim anyone: a confirmed role set survives a reload

Brief-version: 2
Branch: claude/claim-anyone-roles
Fix-of: #3354
Size: 4 files, ~100 lines
Model: opus (sign-up and sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen; no visual change)

## Goal
Sign-up from a claim link stores the role set the person confirmed, not only their taps.
Today `claim_signup_roles_v1` holds `added`, `removed`, `confirmed`. After Continue, a reload rebuilds
the ticks from the default plus taps and depends on the link peek to re-add the profile's roles.
If the peek fails or times out, those roles are lost, and `[]` can be saved.
Switch off stays exactly as today.

## What main lacks
- changes: the choice stores the confirmed role set -- grep: confirmedClaimRoles

## Inventory first
Before editing, write INVENTORY.md in your notes: every state of the sign-up role ticks (default, peek
loading, peek answered, peek failed, confirmed, reloaded) with file:line, gaps listed, and a coverage count.

## Files
1. `src/lib/auth-otp-routing.ts`
2. `src/pages/Auth.tsx`
3. `src/lib/__tests__/auth-claim-roles.test.ts`
4. `src/pages/__tests__/AuthClaimSignup.test.tsx` (if it exists; else the suitable Auth claim test)

## Fixes
1. Continue on "What do you do?" stores the shown role set with the choice.
2. After a reload, the ticks are that stored set, whether the peek answers, fails or times out. A late peek never changes it.
3. A tap made after Continue updates the stored set too, so a later reload keeps it.
4. An empty role set is never sent: if it is empty, "What do you do?" is shown again.
5. Tests for 1-4. Run them against the unfixed code first and say which failed.

## Done
`npx vitest run src/lib src/pages` and `npx tsc --noEmit` clean for branch files. Push, do not merge.
