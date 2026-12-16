# Several emails C1a: sign-in swap (lib + screens 15/16)

Behind `flags.severalEmails` (`VITE_ENABLE_SEVERAL_EMAILS=true`, remove by 2026-12-30). OFF = today exactly: the gate is not mounted, so no listener, no call, no screen.

- `src/lib/accountSwap.ts` (new): `settleAccountSwap(session, signOut)` (pass `signOut` from `useAuth`) and a small subscribable `{phase, maskedEmail}` state. One flight per user id; joined:false or swapped-into ids are not asked again. joined:true shows `opening`, then verifyOtp({token_hash,type}). An HTTP error, a failed verifyOtp, or no answer (retried once) on a fresh sign-in leads to the useAuth signOut (the one choke point) and `failed`. No answer on an old session keeps the session. A 404 counts as no answer (function not deployed).
- `src/components/AccountSwapGate.tsx` (new): onAuthStateChange SIGNED_IN/INITIAL_SESSION, deferred with setTimeout 0. Shows screens 15 and 16 with the brief's px values.
- `src/App.tsx`: `{flags.severalEmails && <AccountSwapGate />}` in AppShell (inside router + AuthProvider).
- `src/lib/featureFlags.ts`, `scripts/flag-expiry.json` (6th file, needed because check:flag-expiry requires every flag to have an expiry date).
- `src/lib/__tests__/accountSwap.test.tsx`: one test per "what can go wrong" item, 18 tests.

Reviewer note (code-review, low): an HTTP 5xx on a page reload of an OLD session also signs the person out. The brief says to fail on any HTTP error, so this follows the brief. The owner should confirm this before the flag goes on.

## Verified on real data
- Shapes surveyed: prod auth.users counts only (read-only): 176 users, 0 without email, 0 with a local part of 2 characters or fewer, 0 without @, longest domain 24 characters. The mask "first 2 + bullets + @domain" never shows a whole local part.
- Checks run: vitest accountSwap (18/18); tsc --noEmit 0 errors; check:mojibake; check:flag-expiry; npm run lint (7 links red on main in files this PR does not touch: onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid, flag-expiry self-test).
- NOT verified: the live account-signin-swap function (no real second-email sign-in tried); real amr timestamps from a magic-link session.
## Phone QA
- Sizes checked: 390x844 (Playwright, real AccountSwapGate in a harness, phase driven by hand)
- Walked: screen 15 (title 28px/800, masked email 13px #a39a8b, bar 120x8 #231f19, centred); screen 16 (h1 28px/800, p 15px, two 342x44 buttons), Try again goes to /auth?mode=signin and the phase is idle, Back to the site goes to / and the phase is idle; no horizontal scroll; no page errors.
- Not verified: inside the full app on a Vercel preview with the flag on (preview has the flag off); a real phone.

## Handover
- PR not opened: this worker may not run gh api and gh pr is not available here. Open it from branch claude/several-emails-c1a with the text above as the body.
- tsc run on the final commit: 0 errors in branch files.
- Next slice: wire AuthCallback, Auth, JoinPage, checkout and claimMyDancerProfile to settleAccountSwap.
