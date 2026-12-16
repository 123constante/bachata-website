Size: 5 files, 120 lines
Design: mockup v4 screens 15 and 16 (built in C1a, unchanged here). No visual change in this fix.

# Several emails C1b, review fix round 1 (PR #3398, head b976feb)

Repo 123constante/bachata-website. Continue on branch claude/several-emails-c1b (PR #3398 is open). Read this brief with `git fetch origin brief/several-emails-c1b && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c1b-r1.md`. Never run `gh api`.

## Fix (from the independent review; both blockers are required)
1. `src/lib/accountSwap.ts` calls `supabase.auth.signOut` directly. The guard in `src/lib/__tests__/personScopedStorage.test.tsx` allows it only in `hooks/useAuth.tsx`, so CI is red, and the fallback skips clearing personal data. Remove the direct call. This replaces the "Fallback" line of the first brief. `sessionAfterSwap` waits, at most 5 s, for the gate to register the app `signOut`; if none registers, return null. Do not edit the guard test.
2. `run()` caches the doorway user id in `settled` after a successful swap, so a second sign-in with the second email in the same page load is not swapped and returns the second account's session. Never cache the doorway id on `'swapped'`, and clear `settled` on SIGNED_OUT (no supabase call inside the auth callback). Tests for both orders: (a) swap, sign out, sign in with the second email again = asks and swaps again; (b) sign in with B not joined, sign out, join, sign in with B = asks again.
3. `src/pages/AuthCallback.tsx`: a failed dynamic import of the swap module, or a null result, must not leave the skeleton for ever. Use the page's existing failure path (or go to /auth). Switch off = unchanged.

## Inventory first
Before changing code, write INVENTORY.md (paste it in the PR body): every caller of `settleAccountSwap`, `sessionAfterSwap`, `registerSwapSignOut` and every read or write of `settled`, file:line, GAPs listed. End with a coverage count (X of Y).

## Files (5)
`src/lib/accountSwap.ts`, `src/components/AccountSwapGate.tsx`, `src/pages/AuthCallback.tsx`, `src/components/MagicLinkConfirmation.tsx`, `src/lib/__tests__/accountSwap.test.tsx`.

## Done
Run each new test against the unfixed code first. Run the WHOLE unit suite (`npm run test:unit`), not only the swap file, and it is green. tsc 0 new errors. Update the PR body: fill every "TO FILL", keep a "Not verified" line.
