# Handover: claim anyone W2 (sign-up ticks the profile's own roles)

Ticket dt_6875a4703806. Branch `claude/claim-anyone-signup`. Brief: brief/claim-anyone-signup docs/briefs/claim-anyone-w2.md (sha 9aa3fb2).

## Done
- Code commit 309f92b: helpers in auth-otp-routing.ts (claimLinkToken, withClaimRoles, claimPreselect, initialClaimSignupRoles, loadClaimSignupRoles), Auth.tsx peek + hold, AuthCallback skip, new test file.
- One /code-review round (low): one finding (pending stuck if returnTo changed mid-peek), fixed by deriving pending from the current token.
- tsc run on 309f92b: 0 errors in branch files.

## Left / next steps
- PR NOT OPENED: the routine forbids gh api and no other PR path works here. Owner/orchestrator: open a PR from this branch with the body below (both PR-body checks exit 0 on it).
- Preview URL: needs owner (api.vercel.com blocked by this session's network policy).
- Not verified: live peek against a real token, AuthCallback skip test, real phone.

## PR body
## Summary
- Claim anyone W2: with `VITE_ENABLE_CLAIM_ANYONE` on, a sign-up returning to `/claim/teacher-link/<token>` starts with the profile's own roles ticked (from `peekClaimLink(token).roles`: teaching->Teacher, djing->DJ, dancing->Dancer, kept with the Dancer default), not always Teacher.
- Continue waits ("Checking your link...") while the peek loads, unless the person has already changed a tick (their choice is never overwritten). Peek failure, non-open link or a 6 s timeout leaves Dancer only.
- AuthCallback skips the "Already listed?" step for a claim-link sign-up with this switch on too.
- Switch off: exactly today, including `TEACHER_CLAIM_SIGNUP_ENABLED` (Teacher pre-tick).
- Files: `src/lib/auth-otp-routing.ts`, `src/pages/Auth.tsx`, `src/pages/AuthCallback.tsx`, `src/lib/__tests__/auth-claim-roles.test.ts`.
- Inventory coverage: 8/9 cases (AuthCallback skip is code-only, no new test).
- Risk: risky (sign-up), behind VITE_ENABLE_CLAIM_ANYONE off
- Preview URL: needs owner (Vercel API host blocked from this worker; see the Vercel check on this PR).

## Verified on real data
- Shapes surveyed: prod (read-only SELECT) has `peek_teacher_admin_claim_link_v1` returning `roles` and `admin_unclaimed_people_v1` present; role mix of unclaimed profiles per plan (2026-12-16): teaching 59, dancing+teaching 30, all three 20, dancing+djing 7, djing 3, dancing 3. Tests cover DJ-only, all three, error, used/revoked/expired/invalid.
- Checks run: `npx vitest run` src/lib/__tests__/auth-claim-roles.test.ts + all src/pages tests (62 files, 1142 pass); `npx tsc --noEmit -p .` 0 errors in branch files; `npm run check:mojibake` clean; `npm run lint` 6 links red, all identical on main (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid), none in touched files; eslint on touched files same 10 findings as main.
- NOT verified: a real peek against a live claim token (walk used stubbed peek answers of the prod shape); AuthCallback "Already listed?" skip has no new test; preview deploy not opened.

## Phone QA
- Sizes checked: 390x844 (local dev server, switch on, stubbed peek)
- Walked: DJ-only link (Dancer only + Continue disabled with "Checking your link..." while loading, then Dancer+DJ, Continue enabled); peek 500 (Dancer only, Continue enabled); tick Organiser during load (kept Dancer+Organiser after peek); /events returnTo (no peek call).
- Not verified: real phone; switch-off walk (unit-tested only); preview URL.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiALU4EHonXyqGdxsrQ
