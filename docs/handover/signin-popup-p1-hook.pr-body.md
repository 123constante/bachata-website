## Summary
- The email send and the code check of the live sign-in page now live in one hook, `src/hooks/useEmailCodeSignIn.ts`. `Auth.tsx` uses its send half and `MagicLinkConfirmation.tsx` its check half. PR 2 can put the same box in three popups without a second copy.
- The hook owns: the send, the check, the 3-wrong-codes lock, run-out, the 60 s resend wait, the account swap, and the `code_sent` / `code_ok` / `code_fail` counts. It does not navigate, holds no words and no markup; the caller decides what follows a good code.
- No switch, no screen change.

### Differences from today on /auth
- **A double tap now sends one email.** On main, a double tap on "Email me a sign-in link" sent two (measured in the browser walk). The brief asks for one.
- If the browser's storage is full after a send that worked, the page no longer says the send failed.

### Kept as it is, though odd
- The raffle look empties the box after any failed check, also with no signal. Every other look keeps the typed code.
- A resend that never reached the server says "We couldn't send your email", with no separate offline wording.

### For PR 2
- `surface` is a parameter (/auth stays `auth_page`), and `MagicLinkConfirmation` takes it as a prop. It only reaches the `auth_code_verified` analytics event: the `trackAuthStep` counter stores step and outcome only, so it cannot tell a popup from /auth without a database change.
- On an event's own address the hook turns a path into that event's full address, for both the emailed link and the typed code. /auth switches this off (`fullReturnOnEventHost: false`) because it already gets its final value and must not change.

### Tests
- New: 29 tests for the hook.
- One existing test edited, not loosened: `accountSwap.test.tsx` reads the source of the file that loads the account swap. That code moved, so the path now names the hook; the assertions are the same.
- Size: 5 files, not 4 (that test path), plus this text. Hook 281 lines, its tests 264; the two screens lose 138 lines net.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-24. 221 accounts: 4 unconfirmed, 0 anonymous, 0 without an email, 0 mixed-case, longest address 57 characters. Sign-in counter, last 60 days: code_sent ok 250, fallback 159, error 9, refused 2; code_ok 191; code_fail wrong 19 (no expired, no error). Each of these outcomes has a hook test.
- Checks run: the 19 existing test files that name Auth or MagicLinkConfirmation (284 tests) pass; the 29 new tests pass; tsc 0 errors; knip, dancer-area-isolation, mojibake, integrity, legacy tables and RPCs pass; 14 sign-in and header browser specs pass; production build succeeds. Already red on main, with the same result on this branch: 17 unit tests in 5 files (live-database contracts and integrityCouldNotRun), rpc-typing, wallclock-brand, images (strict), lint:architecture, no-social-word, years-dancing-formatter, journey-grid, p3-refusal-reasons, bundle-budget, first-load-requests, chunk-cycles, lazy-route-css. Some of these may be red only in the cloud container.
- NOT verified: no real email was sent and no real code was typed; the account swap was tested with a mock only; bundle size was not measured, because its check cannot run on main either; the rest of the e2e suite, the phone suite and the built-site specs were not run locally.

## Phone QA
- Sizes checked: 390x844, this branch and main side by side
- Walked: /auth sign-in with a mocked server: double tap on send, code typed with no signal, three wrong codes to the lock, reload on the locked box. Same messages and same kept digits on both, apart from the single email on a double tap.
- Not verified: the sign-up form, poster look and raffle look were covered by component tests, not walked in the browser; no real phone; no other screen size.
