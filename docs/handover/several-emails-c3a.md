# several-emails C3a handover

Done: AddEmail.tsx (lazy from SignInEmails, `onAdd` prop dropped), 5 calls in signinEmails.ts, 54 tests in SignInEmails.test.tsx (add flow table). Step 2 runs once; Try again resumes at 3/4/5. `routeOtherCases` in AddEmail.tsx is the single hook C3b replaces.
## Left / next
C3b: the "email already had a login", kept-not-me and can_join-false cases (now the fallback view D).
## Verified
vitest SignInEmails.test.tsx all pass. Server calls mocked (server switch off in prod).
## Not verified
Real server replies, browser walk 390x844, check:bundle-budget (needs a build, not run), PR checks. tsc: 0 errors in branch files (tsconfig.app.json). Wider vitest src/components/account + src/pages: 1519 pass.

## Round 2 (review 3421-r1 fixes)
Done: F0 (AddCallFail not exported), F1 lost join reply (refetch list, "Email added" if present), F2 close mid-request (alive ref, no later step; sent join refreshes list on close and when its reply lands, new `onListChanged` prop), F3 autofill spreads 6 digits, F4 error border after failed send (inventory row 25), F5 keeps "works for 15 minutes", F7 local boundary + retry line around lazy AddEmail. F6 left. Tests: one per fix (plus F1 negative, F5) in SignInEmails.test.tsx; fail on old code.
Verified: vitest src/components/account + src/pages 1527 pass; check-knip green (565 = baseline); check:mojibake clean; `npm run build` ok; tsc -p tsconfig.app.json: 0 errors in branch files.
Not verified: `check:bundle-budget` FAILS with "perf-budgets.json entry src/modules/dancer-app/dancer-app.tsx is not in the client manifest" (same without these changes; config issue, not this slice); browser walk 390x844; real server replies; PR body (worker has no gh).
