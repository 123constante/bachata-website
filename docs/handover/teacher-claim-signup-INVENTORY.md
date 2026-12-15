# Handover: Create account on the teacher claim link (S4)

Branch `claude/teacher-claim-signup-web`. Switch `VITE_ENABLE_TEACHER_CLAIM_SIGNUP`, default OFF.

## Done
- `claimSignupFlag.ts` (new switch), `TeacherLinkClaimPage.tsx`. CORRECTION (fix1): the first push did NOT change `.env.example`; fix1 added `VITE_ENABLE_TEACHER_CLAIM_SIGNUP=` beside `VITE_ENABLE_TEACHER_DETAIL=`.
- Page: `TeacherLinkClaimPage.tsx` (switch ON, signed out, open link: `Create account` -> `/auth?mode=signup&returnTo=<teacherLinkReturnTo(token)>`, secondary `I already have an account · Sign in` -> existing signin href).
- `__tests__/teacherClaimSignup.test.tsx`: 16 tests (ON render and hrefs, returnTo accepted by `sanitizeReturnTo`, OFF identical, peek network error, used/revoked/expired/invalid, signed in, redeemed, email_unproven, taken, already_linked ok true and false, rate_limited, thrown redeem).
- Existing `teacherClaim.test.tsx` untouched and still passes (34 tests).

## The risk: does a brand-new sign-up leave a claimed stub?
NO. Read from production with SELECT only:
- Trigger `trg_handle_new_dancer_profile` on `auth.users` inserts a `dancer_profiles` row (`id` = user id, `profile_source` = 'auto_stub') and sets NO `claimed_by`.
- No other INSERT trigger on `dancer_profiles` sets `claimed_by`. Of 155 `auto_stub` rows, 2 have `claimed_by` set (not by sign-up).
- `redeem_teacher_admin_claim_link_v1` only reports `already_linked` ok false when `dancer_profiles.claimed_by = uid AND id <> uid` exists; the stub (id = uid, unclaimed) is excluded. `_account_link_refusal_v1` also excludes `id = p_user_id`.
- `_link_account_to_dancer_profile_v1` merges the stub into the target (D18 rule) and `_stub_retire_after_link_v1` archives it. One profile results.
Not proven: an end-to-end redeem with a real fresh account (read-only access, no writes).

## Mockup vs brief
Mockup section D copy wins: `Create an account to take over this page. You can add your photo next.` (brief said `Make an account with your email. We send you a code. This link works once.`). Mockup button labels match. fix1 (owner, 2026-12-15): the mockup D card is now built, including `Teacher · <city>` from peek `city` (shows `Teacher` while the peek has no city). See `teacher-claim-signup-fix1-INVENTORY.md`.

## Verified / Not verified
- `npx vitest run src/modules/teacher-claim`: 50 passed. `npx tsc --noEmit -p .`: 0 errors. `check:mojibake` clean.
- 390x844 screenshot, switch ON, signed out, peek mocked: shown at scratchpad `claim-signup-390x844.png` (not committed; brief allows 5 files).
- NOT verified: real sign-up round trip through the auth page and email code (auth page not touched; only the returnTo acceptance is tested); preview deploy; `npm run pre-ship`; PR not opened (no `gh` allowed in this run), owner opens PR from this branch.

## fix1 (S4 fix1)
- Card from mockup D on the switch-ON signed-out screen; `city` read defensively in the peek parser; `.env.example` line added; test that `shouldHonorReturnTo` honours the claim link for a new account (needs `VITE_ENABLE_ORGANISER_SELF_SERVE` on); card tests for city present / null / empty and switch OFF unchanged.
- vitest teacher-claim: 54 passed. `npm run typecheck`: 0 errors. check:mojibake clean. 390x844 walk on local vite with peek mocked (city Madrid and null).

## PR body (first push, superseded by the PR)
## Verified on real data
- Shapes surveyed: read-only SELECT of the two redeem functions, the auth.users trigger and 155 auto_stub rows (2 with claimed_by set); answer above: a fresh sign-up leaves no claimed stub.
- Checks run: vitest teacher-claim (50 pass), tsc 0 errors, check:mojibake.
- NOT verified: live sign-up with a new account; email code step; pre-ship.
## Phone QA
- Sizes checked: 390x844
- Walked: signed-out open link, switch ON, peek mocked
- Not verified: other states in a browser (covered by tests)
