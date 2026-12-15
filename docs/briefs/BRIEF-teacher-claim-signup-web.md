# BRIEF: Create account on the admin teacher claim link (S4, Website repo)

Branch: claude/teacher-claim-signup-web. One PR, switch OFF. Model: Sonnet.
Size: 5 files, 250 lines

## Why
Feature law: plans/FEATURE-teacher-onboarding.md Done 5: "A signed-out person on a claim link can create an account and ends owning that profile, with one profile (not two)." Today `src/modules/teacher-claim/TeacherLinkClaimPage.tsx` (route `/claim/teacher-link/:token`, flag teacherAdminClaim) shows signed-out people only `Sign in with email code` (`/auth?mode=signin&returnTo=...`). A teacher with no account is stuck.

## Build
1. New switch `VITE_ENABLE_TEACHER_CLAIM_SIGNUP`, default OFF. Add `src/modules/teacher-claim/claimSignupFlag.ts` (copy the pattern of the existing flags in `src/lib/flags`; read it first) and a line in `.env.example`.
2. Switch ON, signed out, link `open`: keep the heading `Is this you?`, the name, and change the copy to `Make an account with your email. We send you a code. This link works once.` Buttons: primary `Create account` linking to `/auth?mode=signup&returnTo=<encoded teacherLinkReturnTo(token)>`; secondary text link `I already have an account` linking to the existing signin href. Use the existing `claimAuthHref` style in `src/modules/class-join/teacherClaimApi.ts:48` as the model. Match the mockup sections for the claim screen in the frozen mockup https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (read it with the Artifact tool, action read); if its copy differs from this brief, the mockup wins and say so in the PR.
3. Switch OFF: page renders byte-for-byte as today.
4. After sign-up returns to the link, the existing `This is me` flow runs. The returnTo MUST survive sign-up and the email code step (test it).

## The risk to prove (do not guess)
A fresh sign-up may auto-create an empty dancer profile claimed by the new account. Then `redeem_teacher_admin_claim_link_v1` returns `already_linked` with ok false ("Your account already has a profile") and the teacher is stuck. Read `_link_account_to_dancer_profile_v1` and `redeem_teacher_admin_claim_link_v1` (supabase/migrations/20261203235426_teacher_admin_claim_link_v1.sql, in the admin repo 123constante/bachata-admin, origin/main) and the sign-up trigger path. Write the answer in the PR body: after a brand-new sign-up, does a claimed stub exist? If YES: STOP, do not build a workaround, report it; this is a stored-data choice for the owner. If NO: continue.

## Failure list (each gets a test)
Network error on peek (keeps retry text, no dead-link text); link used / revoked / expired / invalid (dead copy, no Create account button); already signed in (no Create account, `This is me` as today); signup returns to link then redeem returns `email_unproven` (existing EmailCodeProof path still works); `taken`; `already_linked` ok true repeat goes to /account/t; `rate_limited`. Typed input is never lost on any error (no typed input on this page; the email typed at sign-up is the auth page's job: do not touch it).

## Files
`src/modules/teacher-claim/TeacherLinkClaimPage.tsx`, `src/modules/teacher-claim/claimSignupFlag.ts`, `src/modules/teacher-claim/__tests__/teacherClaimSignup.test.tsx` (new, leave the existing test file alone), `.env.example`, `docs/handover/teacher-claim-signup-INVENTORY.md`. Touch nothing else.

## Proof in the PR
Tests with mocked RPCs for every line above, switch OFF identical render, `npx vitest run` on these tests passes, `npx tsc --noEmit -p .` 0 errors. A 390x844 screenshot of the signed-out open state with the switch on.

## Done when
Push once. Never merge or approve. Stop after the push and report. Final commit subject ends with [worker-done <ticket>].
