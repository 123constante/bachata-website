# Handover: subdomain sign-in D slice 1

Done: `useSignedInHint(here)` in src/lib/signedInHint.ts (returns hintAccount, signInHref, accountHref; exports WWW_ACCOUNT_URL). GlobalHeader, MenuSheetV2, MenuSheet use it. Hint on + no session: top menu row "Account" (www /account, same tab); Sign in uses the event-return href on a subdomain. Flag off / no hint / www unchanged.
Tests: src/lib/__tests__/signedInHintHook.test.tsx (flag x hint x session x host, both menus). Three existing tests (globalHeaderSigninHint, signinHintReturnUrl, navV3Bar) mocked the module's currentHost; an in-module hook cannot see that mock, so they now stub location + the bc_hint cookie instead. Same assertions.
Left: slice 2 (tickets note). PR NOT opened: this run was told plain git only (no gh), so open the PR from claude/subdomain-signin-d.

TAP TABLE: Account row | https://www.bachatacalendar.co.uk/account (same tab) | prototype. Sign in | /auth?mode=signin&returnTo=<event URL> | prototype. My tickets | unchanged | prototype.

tsc (tsconfig.app.json) run: 0 errors in branch files (25 repo-wide, pre-existing). Not verified: 390x844 browser walk, Vercel preview, full CI job steps, /code-review.
