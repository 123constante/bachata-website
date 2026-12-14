# Brief: claim link lets a person with no account claim (P464)
Brief-version: 2
Branch: claude/p464-claim-signup
Lane: careful. Repo 123constante/Website. One PR. Sign-in change.
Size: 4 files, ~90 lines
Design: none (logic only: one code send may now create the account; nothing visible changes)

## Goal
/claim/:token, signed out, email with no account: EmailCodeProof sends with shouldCreateUser:false, so it only shows "We could not send the code". The person can never claim.

## What main lacks
- extends: EmailCodeProof can create the account -- grep: createUser

## Files
src/modules/organiser/shared/components/EmailCodeProof.tsx
src/modules/organiser/claim-link/ClaimLinkPage.tsx
and their tests

## What to build
1. EmailCodeProof: new prop createUser (default false). When true: shouldCreateUser:true, and send the same new-account metadata as src/modules/admin-organisers/join/joinApi.ts does (organiser role only). Other callers unchanged.
2. ClaimLinkPage passes createUser={!user}.
3. Read before coding and report: (a) the signup allowlist refusal (src/lib/auth-otp-routing.ts isSignupAllowlistRefusal): when it hits, show the existing wording used for it elsewhere, not "try again"; (b) a new account gets the signup email: confirm from repo config/docs that it carries a code that verifyOtp type 'email' accepts (the join flow already relies on this); (c) redeemClaimLink and the server claim function accept a brand-new otp session with no profile yet (read the SQL; SELECT only). If any of these fails, stop and report.
4. Failure list, a test for each: send fails (typed email survives Back), allowlist refusal, wrong code, signed-in user (createUser false), other callers still send shouldCreateUser:false.

## Do NOT touch
Migrations, other pages, other copy, .env*, workflows, scripts.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tsc + edited tests pass; last commit subject ends with the [worker-done ...] marker.
