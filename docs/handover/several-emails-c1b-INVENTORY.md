# INVENTORY: several emails C1b (sign-in steps wait for the account swap)

Every place, after a sign-in, that uses the session or the user id (or calls the
server as the signed-in user, which uses the client's stored session). Line
numbers are on branch `claude/several-emails-c1b`. "Covered" = with
`flags.severalEmails` ON it runs only after `sessionAfterSwap()` resolved, and
on the session it returned (the main account after a swap).

## src/pages/AuthCallback.tsx (`resolveSession`)

| # | file:line | use | covered |
|---|-----------|-----|---------|
| 1 | AuthCallback.tsx:223-230 | `session` replaced by `await sessionAfterSwap()`; null = stop | yes (the gate) |
| 2 | AuthCallback.tsx:233 | `claimAtSignIn` (RPC as the stored session) | yes |
| 3 | AuthCallback.tsx:242 | `isFirstSignIn(user)` for the finish hop | yes (new user) |
| 4 | AuthCallback.tsx:247 | `signInDeletionTarget` (RPC) | yes |
| 5 | AuthCallback.tsx:258 | `claimOrganisersAtSignIn(user.id)` | yes (new user id) |
| 6 | AuthCallback.tsx:271 | `user.user_metadata` role intent | yes |
| 7 | AuthCallback.tsx:276 | `isFirstSignIn(user)` + `recordRoleIntent` (RPC) | yes |
| 8 | AuthCallback.tsx:277 | `readHoldsOrganiserSeat` (RPC) | yes |
| 9 | AuthCallback.tsx:294 | `acceptTerms` (RPC) | yes |
| 10 | AuthCallback.tsx:295 | `user.user_metadata` (role, name, city, dance role) | yes |
| 11 | AuthCallback.tsx:309 | `fetchMyPersonaId` (RPC) | yes |
| 12 | AuthCallback.tsx:322 | `dancer_profiles` select | yes |
| 13 | AuthCallback.tsx:432 | `resolveCanonicalCity` (reads) | yes |
| 14 | AuthCallback.tsx:442 | `saveMyDancerProfile` (RPC write) | yes |
| 15 | AuthCallback.tsx:475-484 | `getSession` / `onAuthStateChange` feed `resolveSession` | entry: no supabase call runs in the callback's tick (dynamic import first) |
| 16 | AuthCallback.tsx:499 | fallback timer `getSession` (presence only, after `resolved`) | n/a: only asks "is anyone signed in" |

## src/components/MagicLinkConfirmation.tsx (`verify`)

| # | file:line | use | covered |
|---|-----------|-----|---------|
| 17 | MagicLinkConfirmation.tsx:164 | `verifyOtp` creates the session | is the sign-in itself |
| 18 | MagicLinkConfirmation.tsx:171-175 | `sessionAfterSwap()` before `onVerified()`; null = no `onVerified`, never the wrong-code path | yes |

## src/pages/Auth.tsx (`handleCodeVerified`, runs as `onVerified`)

| # | file:line | use | covered |
|---|-----------|-----|---------|
| 19 | Auth.tsx:526 | `acceptTerms` (RPC) | yes (after #18) |
| 20 | Auth.tsx:532 | `hasAcceptedTerms` (RPC) | yes (after #18) |
| 21 | Auth.tsx:542 | `acceptTerms` after the terms card | yes (after #18) |
| 22 | Auth.tsx:529/533/543 | `continueToCallback` -> AuthCallback | yes (#1) |

## GAPs

- GAP-1 (not in this slice): JoinPage, TicketPickerB1, EmailCodeProof sign-ins (next slice, per the brief).
- GAP-2: AuthCallback, flag ON, `sessionAfterSwap()` returns null because the person
  was signed out elsewhere (not a failed swap): the callback stops on its loading
  skeleton (`resolved` set, timeout cleared, as the brief asks). A failed swap is covered
  by screen 16 over it.
- GAP-3: a failed dynamic import of `@/lib/accountSwap` (flag ON). Low risk: the gate
  already loaded that module statically when the flag is ON. In MagicLinkConfirmation it
  is caught (no `onVerified`, no wrong-code text); in AuthCallback the callback stops.

## Coverage

20 of 20 post-sign-in uses run after the swap (rows 2-14 and 18-22 plus the session
swap itself, row 1; rows 15-17 are entry points / the sign-in itself, row 16 a
presence check). 22 rows listed in total; 3 GAPs, all outside or at the edge of this slice.

## Review fix round 1 (brief r1): callers and `settled`

Line numbers on the r1 head of `claude/several-emails-c1b`. Test-file uses are left out.

| # | file:line | what | r1 state |
|---|-----------|------|----------|
| R1 | src/components/AccountSwapGate.tsx:42 | `settleAccountSwap(session, app signOut)` on SIGNED_IN / INITIAL_SESSION (deferred) | unchanged |
| R2 | src/lib/accountSwap.ts:220 | `sessionAfterSwap` calls `settleAccountSwap` with the registered app signOut | covered: waits at most 5 s for it; none = null, no ask, no direct `supabase.auth.signOut` |
| R3 | src/pages/AuthCallback.tsx:229 | `sessionAfterSwap()` | covered: null or a failed import = `navigateToSignInFallback("manual")` |
| R4 | src/components/MagicLinkConfirmation.tsx:173 | `sessionAfterSwap()`; null = stop before `onVerified` | unchanged (GAP-A) |
| R5 | src/components/AccountSwapGate.tsx:34 | `registerSwapSignOut(app signOut)`; the returned unregister runs on unmount | covered |
| R6 | src/components/AccountSwapGate.tsx:39 | `forgetSettledSwaps()` on SIGNED_OUT (no supabase call in the callback) | covered (new) |
| S1 | src/lib/accountSwap.ts:23 | `settled` declared | - |
| S2 | src/lib/accountSwap.ts:122 | read in `run` (inside the lock) | covered |
| S3 | src/lib/accountSwap.ts:139 | write: id that answered `joined:false` | covered: cleared on SIGNED_OUT |
| S4 | src/lib/accountSwap.ts:153 | write: the MAIN id after a swap; the doorway id is never written | covered (fix 2) |
| S5 | src/lib/accountSwap.ts:163 | clear: `forgetSettledSwaps` | covered (new) |
| S6 | src/lib/accountSwap.ts:170 | read in `settleAccountSwap` | covered |
| S7 | src/lib/accountSwap.ts:230 | clear: test-only reset | n/a |

GAPs:
- GAP-A: on the typed-code screen a null result (no gate signOut within 5 s) returns before `onVerified` and the screen stays as it is; the brief's item 3 covers AuthCallback only.
- GAP-B: an ask still in flight when SIGNED_OUT lands can write its id after the clear (S3/S4); the next sign-in of that id then is not asked until the next sign-out. Narrow (needs a sign-out during the ask).

Coverage: 11 of 13 rows covered or n/a; 2 GAPs (A, B).
