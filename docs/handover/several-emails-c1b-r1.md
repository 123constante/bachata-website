# Handover: several emails C1b, review fix round 1 (dispatch-ticket dt_efa270c1566c)

## Done
- Fix 1: no direct `supabase.auth.signOut` in `accountSwap.ts`; `sessionAfterSwap` waits at most 5 s for the gate's app signOut, none = null.
- Fix 2: doorway id never cached on a swap; `settled` cleared on SIGNED_OUT by the gate (`forgetSettledSwaps`). Tests (a) and (b) added.
- Fix 3: AuthCallback: failed import or null = `navigateToSignInFallback("manual")`.
- 8 new tests, all fail on the unfixed code; accountSwap.test.tsx 44/44 green.
- tsc run on 0c78245: 0 errors in branch files (0 repo-wide). check:mojibake clean.
- Whole unit suite: 40343 passed, 18 failed, none in branch files (13 live-DB contract tests: fetch failed in sandbox; 5 integrityCouldNotRun: sandbox env; 1 newNightFlyer: passes alone).
- Inventory r1 section appended to `docs/handover/several-emails-c1b-INVENTORY.md` (11 of 13, GAP-A, GAP-B).

## Not verified
- PR body NOT updated on GitHub: this worker may not run `gh api` and `gh pr` is refused here. Owner/orchestrator: paste the body below into PR #3398 (both body checks exit 0 on it).
- PR checks per job and the Vercel preview URL (no GitHub/Vercel read access here).
- A real swap with the switch ON; a phone walk of round 1 (no visual change).
- /code-review skill not run; self-reviewed the diff by hand.

## Left / next steps
- Update the PR #3398 body; read CI per job; GAP-A (code screen on a null result) if wanted.

## PR body

## Summary
- Several emails C1b: code that runs right after a sign-in waits for the move to the main account, then re-reads the session, so it never acts on the second account. Behind `flags.severalEmails`; OFF = today exactly (no new call, no new request, no static import).
- Review fix round 1:
  1. `accountSwap.ts` no longer calls `supabase.auth.signOut`. `sessionAfterSwap` waits at most 5 s (`SIGN_OUT_WAIT_MS`) for the gate to register the app `signOut` (which also clears personal data); none = null, no ask. The personScopedStorage guard test is untouched.
  2. The doorway (second-email) id is never cached after a swap; the gate clears `settled` on SIGNED_OUT (`forgetSettledSwaps`, no supabase call in the auth callback). Tests: (a) swap, sign out, sign in with the second email = asks and swaps again; (b) B not joined, sign out, join, sign in with B = asks again.
  3. `AuthCallback.tsx`: a failed dynamic import or a null result goes to the page's own failure path (`/auth?mode=signin&callbackError=manual`) instead of leaving the skeleton up.

## INVENTORY (r1)
| # | file:line | what | r1 state |
|---|-----------|------|----------|
| R1 | src/components/AccountSwapGate.tsx:42 | `settleAccountSwap` on SIGNED_IN / INITIAL_SESSION (deferred) | unchanged |
| R2 | src/lib/accountSwap.ts:220 | `sessionAfterSwap` -> `settleAccountSwap` with the registered app signOut | covered: waits at most 5 s; none = null, no direct signOut |
| R3 | src/pages/AuthCallback.tsx:229 | `sessionAfterSwap()` | covered: null or failed import = failure path |
| R4 | src/components/MagicLinkConfirmation.tsx:173 | `sessionAfterSwap()`; null = stop before `onVerified` | unchanged (GAP-A) |
| R5 | src/components/AccountSwapGate.tsx:34 | `registerSwapSignOut`; unregister on unmount | covered |
| R6 | src/components/AccountSwapGate.tsx:39 | `forgetSettledSwaps()` on SIGNED_OUT | covered (new) |
| S1 | src/lib/accountSwap.ts:23 | `settled` declared | - |
| S2 | src/lib/accountSwap.ts:122 | read in `run` | covered |
| S3 | src/lib/accountSwap.ts:139 | write: `joined:false` id | covered: cleared on SIGNED_OUT |
| S4 | src/lib/accountSwap.ts:153 | write: MAIN id after a swap; doorway id never written | covered |
| S5 | src/lib/accountSwap.ts:163 | clear (`forgetSettledSwaps`) | covered |
| S6 | src/lib/accountSwap.ts:170 | read in `settleAccountSwap` | covered |
| S7 | src/lib/accountSwap.ts:230 | clear: test-only reset | n/a |

GAP-A: typed-code screen, a null result leaves the screen as it is (brief item 3 is AuthCallback only). GAP-B: an ask in flight when SIGNED_OUT lands can write its id after the clear (narrow race). Coverage: 11 of 13 rows; 2 GAPs. Full file: `docs/handover/several-emails-c1b-INVENTORY.md`.

## Verified on real data
- Shapes surveyed: read-only counts on prod (stsdtacfauprzrdebmzg) from round 0: 176 auth users, 12 never signed in, 122 signed in within 30 days, 103 first-sign-in shape, 0 users with more than one auth identity; no several-emails table in prod yet, so no joined second email exists to survey. Round 1 changes no data read.
- Checks run: accountSwap.test.tsx 44/44 green; the 8 new r1 tests fail on the unfixed code first; whole unit suite 40343 passed / 18 failed, all 18 outside this change: 13 live-DB contract tests (fetch failed, no DB from this sandbox), 5 integrityCouldNotRun (sandbox env), 1 newNightFlyer flake (passes alone); personScopedStorage guard 12/12 green; tsc 0 errors; check:mojibake clean.
- NOT verified: a real swap with the switch ON (needs a deployed account-signin-swap and a joined second email); Vercel preview walk; PR checks on GitHub (this worker cannot read them).

## Phone QA
- Sizes checked: 390x844 (round 0, local dev build, switch OFF); no visual change in round 1.
- Walked: /auth?mode=signin and /auth/callback?mode=signin in round 0: render as before, no horizontal scroll. Round 1 only changes where a failed swap lands (/auth?mode=signin, an existing screen).
- Not verified: switch ON on a phone; screen 16 after a failed swap from the callback on a real device; Vercel preview URL not read (no gh access in this worker).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAHP2gHhosKCDCnf4U
