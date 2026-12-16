# several-emails C3a handover

Done: AddEmail.tsx (lazy from SignInEmails, `onAdd` prop dropped), 5 calls in signinEmails.ts, 54 tests in SignInEmails.test.tsx (add flow table). Step 2 runs once; Try again resumes at 3/4/5. `routeOtherCases` in AddEmail.tsx is the single hook C3b replaces.
## Left / next
C3b: the "email already had a login", kept-not-me and can_join-false cases (now the fallback view D).
## Verified
vitest SignInEmails.test.tsx all pass. Server calls mocked (server switch off in prod).
## Not verified
Real server replies, browser walk 390x844, check:bundle-budget (needs a build, not run), PR checks. tsc: 0 errors in branch files (tsconfig.app.json). Wider vitest src/components/account + src/pages: 1519 pass.
