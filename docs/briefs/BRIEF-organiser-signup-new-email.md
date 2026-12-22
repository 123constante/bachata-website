# Brief: a new email on /start-organiser must get a sign-in code

Size: 2 files, 40 lines
Design: none (db/docs/ci)

Repo 123constante/bachata-website, branch `claude/organiser-signup-fixes` (PR #3557, already open; add commits to it, open no new PR).

## Bug
`src/modules/organiser/self-signup/SelfSignupPage.tsx` renders `<EmailCodeProof ... />` without `createUser`, so the send uses
`shouldCreateUser: false`. An email with no account is refused by the live auth server (422 `otp_disabled`), and the page shows
"We could not send the code". A brand-new organiser cannot pass step one. No screen changes.

## Fix
Pass `createUser` on that one call. Change nothing else: other callers of `EmailCodeProof` stay as they are.
`createUser` already tags the new account as organiser and handles the invite-only refusal.

## Proof
Add a test in the self-signup tests: the send from /start-organiser uses `shouldCreateUser: true`.
Check what happens after the code is accepted for a brand-new account (profile-finish gate, then back to /start-organiser at the
who step) by reading the code; say what you found under "Verified" / "Not verified" in the PR body. Fix only if that path is broken
by this change.

## Rules
Keep the existing PR description and add to it. Run the self-signup tests and `npx tsc --noEmit -p .`.
