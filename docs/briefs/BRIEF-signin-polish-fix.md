# BRIEF: sign-in polish fix round 1 (PR #2707 review blocker)

Repo: Website. Branch: claude/signin-polish (existing, PR #2707 open; push more commits to it, do NOT open a new PR). One PR. No new switch.
Size: 3 files, 100 lines max (MagicLinkConfirmation.tsx, AuthCodeStep.test.tsx, tests/client/authSigninPolish.test.tsx).
Design: unchanged from BRIEF-signin-polish.md (dark only).
Review: independent review FAILED #2707 on one blocker plus nits. Report: docs/review/2707-r1.md on origin/claude/review-2707-r1 (git fetch origin claude/review-2707-r1).

## Blocker
MagicLinkConfirmation.tsx (~line 200, after a wrong code the typed digits are kept). `InputOTP` (input-otp) fires `onComplete` only when the value goes from SHORTER than maxLength to FULL. With 8 digits kept in the box: typing again only changes the last digit; pasting/iOS autofill gives 7 old + 1 new digit; fixing one digit yields a correct full code that is never sent. No submit button exists, so the person is stuck.

## Change
1. After a wrong code the person must be able to resubmit. Preferred fix: in the `onChange` of both InputOTP usages (neon branch ~217 and normal branch ~289), when the cleaned value has length CODE_LENGTH and differs from the previous code state and a code error is currently showing (or the previous code was already full), call `void verify(cleaned)`; `verify` already guards double fire (`verifying.current`) and lockout. Typing/editing still clears `codeError` as today. Keep the keep-digits behaviour from the PR.
2. Make sure a full code that is unchanged is not re-sent (no loop on the same wrong code; wrong tries must not burn twice for one entry).
3. Nit, in scope: restore the logo on the sign-up code screen and terms card if the PR removed it (review nit 1); keep the fit-one-screen result on step 1.
4. Nit, in scope: replace the email-prefill `setTimeout(0)` race with a state initialiser or effect that cannot lose to typed text (review nit 2).
5. Do NOT touch anything else.

## Tests (must fail on current branch head first)
- AuthCodeStep.test.tsx lines ~62 and ~138: the helper clears the box before retyping, which hid the bug. Add tests WITHOUT clearing: after a wrong code, (a) editing one digit to make a different full code calls verifyOtp once with the new code; (b) pasting a different 8-digit code calls verifyOtp once; (c) the same code is not sent twice; (d) typing a shorter value then completing still works as before.
- Add the missing tests from the review nits: expiry clears the code; raffle screen does not prefill.
- Run existing Auth*.test.tsx, tests/client/AuthNeonRaffleOnly.test.tsx, neonAuthScreens.test.tsx.

## Rules
HTML entities in JSX. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. New test files under tests/client/. Run npm run check:mojibake, tsc on touched files, lint. Update the PR body labels (check scripts in the dispatch text). Final commit subject ends with the worker-done marker from the dispatch text. Do not merge.
