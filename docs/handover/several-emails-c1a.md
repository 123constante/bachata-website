# Several emails C1a: sign-in swap (lib + screens 15/16)

Behind `flags.severalEmails` (`VITE_ENABLE_SEVERAL_EMAILS=true`, remove by 2026-12-30). OFF = today exactly: the gate is not mounted and, since r1, not even fetched (lazy), so no listener, no call, no screen, and no Supabase client on first load.

- `src/lib/accountSwap.ts` (new): `settleAccountSwap(session, signOut)` (pass `signOut` from `useAuth`) and a small subscribable `{phase, maskedEmail}` state. One flight per user id; joined:false or swapped-into ids are not asked again. joined:true shows `opening`, then verifyOtp({token_hash,type}). An HTTP error, a failed verifyOtp, or no answer (retried once) on a fresh sign-in leads to the useAuth signOut (the one choke point) and `failed`. No answer on an old session keeps the session. A 404 counts as no answer (function not deployed).
- `src/components/AccountSwapGate.tsx` (new): onAuthStateChange SIGNED_IN/INITIAL_SESSION, deferred with setTimeout 0. Shows screens 15 and 16 with the brief's px values.
- `src/App.tsx`: `AccountSwapGate` via `lazyWithRetry`, rendered as `{flags.severalEmails && (<Suspense fallback={null}><AccountSwapGate /></Suspense>)}` in AppShell. **AppShell is dead in production** (live root is `app/root.tsx`), so the gate is not mounted even with the switch ON: the next slice must mount it in `app/root.tsx`.
- `src/lib/featureFlags.ts`, `scripts/flag-expiry.json` (6th file, needed because check:flag-expiry requires every flag to have an expiry date).
- `src/lib/__tests__/accountSwap.test.tsx`: one test per "what can go wrong" item, 18 tests.

## Review r1 fixes (docs/review/3369-r1.md, brief BRIEF-fix-3369-r1)
- F1 switch OFF cost: gate lazy. check:bundle-budget on head and on origin/main (same sandbox): identical per-route lines; home 223.6 KB, vendor-supabase NOT in first load, 0 direct pullers.
- F2 two tabs: `settleAccountSwap` runs inside `navigator.locks.request('account-swap')` (no Web Locks: old behaviour). Inside the lock the stored session (`supabase.auth.getSession()`) is re-read; a different or missing user id returns 'none' with no sign-out. A getSession error carries on as before. Test: two module instances, one shared session and lock: one 'swapped', one 'none', one call, no sign-out.
- F3 old session + server error: `http-error` carries the status; sign out only on 403 or a fresh sign-in. Tests for 401, 429, 500, 503 on an old session.
- F5 opening hang: verifyOtp limited to 15 s (`VERIFY_LIMIT_MS`), then the failed path. Fake-timer test.
- Also: `signOutRef.current = signOut` moved into an effect (eslint react-hooks/refs error in the gate).
- Nits 4, 6, 7, 8 left alone per brief. 25 tests; the 8 new ones fail on the unfixed code.

## Handover (r1 fix worker, dt_42aa55b5962c)
- PR #3369 body NOT edited: this worker may not call the GitHub API. Paste the body below into the PR (both body checks exit 0 on it).
- tsc run on a796b55 (+ this docs commit): 0 errors in branch files (tsc -p tsconfig.app.json, 0 total).
- Preview URL not read: api.vercel.com is blocked from this worker.
- Next slice: wire AuthCallback, Auth, JoinPage, checkout and claimMyDancerProfile to settleAccountSwap.

## PR body (paste into #3369)

## Summary
Several emails C1a: sign-in swap (lib + screens 15/16) behind `flags.severalEmails`, plus the review r1 fixes (docs/review/3369-r1.md, findings 1, 2, 3, 5):
1. Switch OFF costs nothing: `src/App.tsx` loads `AccountSwapGate` with `lazyWithRetry` behind the flag (Suspense, null fallback). No static import of the gate, `accountSwap.ts` or the Supabase client from first load.
2. One ask per browser: the run is wrapped in `navigator.locks.request('account-swap', ...)` (falls back to today's behaviour without Web Locks). Inside the lock the stored session is re-read; if its user id is not the one being asked about (another tab swapped or signed out), the answer is 'none' and nothing is signed out.
3. Old session + server error keeps the session: sign out only when the sign-in is fresh or the status is 403.
4. Screen 15 cannot hang: verifyOtp has a 15 s limit that goes to the failed path.

Owner action: `src/App.tsx` `AppShell` is dead in production (the live root is `app/root.tsx`), so with the switch ON the gate is still never mounted. Not changed here (outside the brief); the next slice must mount it in `app/root.tsx`.

Preview: not read (api.vercel.com is blocked from this worker); see the Vercel check on the PR.

## Verified on real data
- Shapes surveyed: prod read-only counts: 176 users; 1779 sessions, 1778 of them older than 10 minutes (so the reload of an old session is the common path, which is now kept on 401/429/5xx); 36 users with more than one session (the two-tab case is real); amr claims otp 243, password 1536. Earlier: 0 users without email, 0 with a local part of 2 characters or fewer.
- Checks run: vitest accountSwap 25/25 (8 new tests fail on the unfixed code); tsc -p tsconfig.app.json 0 errors; npm run build; check:bundle-budget on head and on origin/main built in the same sandbox: identical per-route first-load and puller lines, home 223.6 KB with vendor-supabase NOT in first load, 0 direct pullers (both red on budget numbers on main too); check:mojibake; check:flag-expiry; eslint on the changed files 0 errors.
- NOT verified: the live account-signin-swap function (no second-email test account); a real two-tab sign-in in a browser (covered by a two-module-instance test with a shared session and lock); GitHub check results (this worker may not call the GitHub API); the Vercel preview URL.
## Phone QA
- Sizes checked: 390x844 (Playwright, local dev server against prod data)
- Walked: home /city/london-gb with the switch OFF and ON: no AccountSwapGate chunk requested with OFF, no account-signin-swap call, no overlay, no horizontal scroll (scrollWidth 390), no page errors. Screens 15/16 unchanged from the earlier harness walk.
- Not verified: screens 15/16 inside the full app (the gate is not mounted in the live root, see Owner action); a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBQd8QwER24YrvuPk5
