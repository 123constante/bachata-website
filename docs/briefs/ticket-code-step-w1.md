# Ticket code step, part 1 of 2: shared sign-in helpers (pure move, no behaviour change)

Branch: `claude/ticket-code-step` (from `main`). Open ONE draft PR; part 2 continues on the same branch and PR.
Brief-version: 2
Size: 5 files, 250 lines

## What main lacks
- No `src/lib/codeStep.ts`; the saved code step and the error classifiers live inside screens. -- grep: classifySendKind

## Goal
The ticket picker (part 2) needs logic that today lives inside other screens. Move it into `src/lib/codeStep.ts` so both can use it. No screen changes, no copy changes.

## Files
1. `src/lib/codeStep.ts` (new). No React, no imports from components or modules. May import `@/lib/auth-otp-routing`.
2. `src/lib/__tests__/codeStep.test.ts` (new).
3. `src/components/MagicLinkConfirmation.tsx`
4. `src/modules/admin-organisers/join/joinModel.ts`
5. `src/lib/termsConsent.ts`

## API of `src/lib/codeStep.ts` (part 2 is written against exactly this)
- From MagicLinkConfirmation: the whole saved code step (`auth_code_step_v1`, 10 minute TTL, try/catch around storage): `readCodeStep(mode)`, `rememberCodeStep(email, mode, at = Date.now())`, `forgetCodeStep()`, `type CodeStep`, plus whatever MagicLinkConfirmation still needs for its wrong-code count (`readRaw`/`write` equivalents). The only addition is the optional `at` argument. MagicLinkConfirmation re-exports `readCodeStep`, `rememberCodeStep`, `forgetCodeStep` so existing importers and tests stay untouched.
- From joinModel: `classifySendKind(error): 'invite_only' | 'blocked_domain' | 'rate_limited' | 'network'` (same order of tests as `classifySendError` today) and `classifyVerifyError(error): 'wrong_code' | 'rate_limited' | 'network'` with `type VerifyFailure`. `classifySendError` stays in joinModel and builds its `JoinStop` from `classifySendKind`; `classifyVerifyError` and `VerifyFailure` are re-exported from joinModel.
- New: `isConnectionError(error): boolean`: true when `navigator.onLine === false`, or the error is a supabase `AuthRetryableFetchError`, or has status 0 / no status and a message matching fetch or network wording. A 500 or any other HTTP status is false.
- From termsConsent: `withTimeout<T>(work: () => PromiseLike<T>, fallback: T, ms: number): Promise<T>` (same behaviour; termsConsent imports it and keeps passing its own `CONSENT_TIMEOUT_MS`).

`personScopedStorage.ts` already lists `auth_code_step_v1`; change only its comment if the chain requires it (then it is file 6: leave it).

## Tests
Saved step: roundtrip, wrong mode, expired at 10 min + 1 ms, future `at`, storage throwing. Classifiers: table of real shapes (403 blocked, 403 invite only, 429, `otp_expired`, "Token has expired or is invalid", fetch failure, 500). `withTimeout`: resolves, times out to fallback. Existing join and MagicLinkConfirmation tests must pass unchanged.

## Done
`npm run test:unit`, `npm run lint`, typecheck and build green; draft PR open with the PR template filled, including an honest "Not verified".
