# BRIEF: sign-in polish cleanup (remove duplicate code left by PR #2707)

Repo: Website. Branch: claude/signin-cleanup. One PR. No new switch. Behaviour MUST NOT change.
Size: 5 files, 80 lines max. Never run `gh api` (permission prompt hangs workers); read this brief with `git fetch origin brief/signin-cleanup && git show FETCH_HEAD:docs/briefs/BRIEF-signin-cleanup.md`.

## Problem
A cleanup sweep of PR #2707 (sign-in polish, merged) found two duplicates it added. Both confirmed by grep on origin/main.

## Change
1. SENDING LABEL: the ternary `stillSending ? <>Still sending&hellip;</> : <>Sending&hellip;</>` exists twice: `src/pages/Auth.tsx` (`const sendingText = ...`, ~line 526) and `src/components/MagicLinkConfirmation.tsx` (inline in the resend button, ~line 401). In MagicLinkConfirmation.tsx add, right after `useStillSending`: `export const sendingLabel = (stillSending: boolean) => (stillSending ? <>Still sending&hellip;</> : <>Sending&hellip;</>);`. Use it at the resend button (`isResending ? sendingLabel(stillSending) : ...`) and in Auth.tsx (`const sendingText = sendingLabel(stillSending);`, import it from "@/components/MagicLinkConfirmation" next to `useStillSending`). Text and output identical.
2. SAVED EMAIL READ: the try/catch read of localStorage `auth_last_email` is written twice: `src/pages/Auth.tsx` (~line 170-175, inside the mount effect) and `src/components/auth/AuthStepper.tsx` (~line 71-77, `rememberedEmail`). Create `src/lib/lastAuthEmail.ts` exporting `readLastAuthEmail(): string` (returns "" when unset or storage throws). Use it in both places. Keep the same semantics: Auth.tsx `if (saved) updateEmail(saved)`; AuthStepper `rememberedEmail` stays a string (`|| ""`). Do NOT touch the two `setItem` writes or `Onboarding.tsx` removal. Do not add the key list entry; `personScopedStorage.ts` stays unchanged.
3. LEAVE ALONE: `export const STILL_SENDING_MS` (a test imports it), the `#ffa600` literals, the OTP input blocks, FocusHeader route check. They are judged not worth changing.

## Tests (must pass; behaviour unchanged)
- Run: tests/client/authSigninPolish.test.tsx, tests/client/AuthNeonRaffleOnly.test.tsx, src/pages/__tests__/AuthCodeStep.test.tsx, any Auth*.test.tsx in src/pages/__tests__, any AuthStepper and MagicLinkConfirmation tests, src/lib/__tests__/personScopedStorage.test.tsx, src/components/account/profiles/__tests__/signOutStorageRace.test.tsx. All green before and after.
- Add one tiny test `tests/client/lastAuthEmail.test.ts`: returns saved value, returns "" when unset, returns "" when localStorage.getItem throws. (New test files go under tests/client/.)
- PR body: "Removed: <n> duplicate blocks, net lines <n>". State "no behaviour change" and list the test files run.

## Rules
HTML entities in JSX, not raw unicode punctuation. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the CI steps that apply (test:unit for these files, lint, pre-ship). Size cap 5 files / 80 lines; if more is needed, stop and say so in the PR body. PR body from ~/.claude/docs/pr-body-template.md with a "Verified on real data" block (honest "Not verified": no browser walk unless you did one). Do not merge.
