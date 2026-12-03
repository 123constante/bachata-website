# BRIEF: teacher claim link, Website part 1 (admin list + claim page), flag off

Repo 123constante/bachata-website (NOT the admin repo). One PR as the bot, max 5 files / 400 lines, stop after the push and report. Do NOT merge or approve. Branch off `origin/main` (the local checkout is stale: `git fetch` first and verify every filename on origin/main). Build behind a NEW switch `teacherAdminClaim` (env `VITE_ENABLE_TEACHER_ADMIN_CLAIM`, default off) in `src/lib/featureFlags.ts`, same style as `organiserClassInvites` (line ~274). Flag off = no new route, no new admin section visible.

Size: 4 files, 380 lines.

## Goal
Admin sees the unclaimed teachers, taps Copy link, shares it on WhatsApp. The teacher opens it, signs in by email code, the profile joins their account. Only 11 of 127 active teachers can sign in today.

## Existing code to reuse (read first)
- `src/modules/class-join/TeacherClaimPage.tsx` + `teacherClaimApi.ts` (organiser-link claim page at `/claim/teacher/:token`; copy its look, steps and tests; do NOT change its behaviour).
- `src/modules/organiser/p3/v2/UnclaimedTeachers.tsx` (list + copy-WhatsApp-link pattern).
- `src/modules/admin-organisers/AdminOrganisersPage.tsx` and the route at `src/components/AnimatedRoutes.tsx:295` for how an admin page is gated.
- `src/modules/organiser/claim-link/ClaimLinkPage.tsx` + `claimLinkApi.ts` for the admin-made organiser link: sign-in by email code then redeem.

## RPCs (built by another worker in the admin repo; names and shapes are fixed; call them with a typed cast until `types.ts` regenerates; mock them in tests)
- `admin_unclaimed_teachers_v1(p_search text)` -> array of `{profile_id, display_name, city_name, has_photo, upcoming_classes, link_status: 'none'|'open'|'expired', link_expires_at}`.
- `admin_issue_teacher_claim_link_v1(p_profile_id)` -> `{ok, link_id, token, expires_at, display_name}` or a raise `invalid_payload: pair_profile` / `not_unclaimed_teacher`.
- `peek_teacher_admin_claim_link_v1(p_token)` -> `{valid, status: open|used|revoked|expired|invalid, display_name}`.
- `redeem_teacher_admin_claim_link_v1(p_token)` -> `{ok, status: redeemed|already_linked|used|revoked|expired|invalid|email_unproven|taken|rate_limited, profile_id}`.

## Screens (mockup v4: https://claude.ai/artifact/Fmob4magSvmqe4RPZgwwix, screens 1 and 2; clone literally incl. copy; use the site's real tokens/classes, not the mockup stand-in CSS)
1. Admin page `/admin/teachers-unclaimed` (admin only, like `/admin/organisers`). Header line "127 teachers · 11 claimed · 116 waiting" (counts from the list). Row: avatar, name, "City · photo · N upcoming classes", button "Copy link". Sorted as the RPC returns. Search box. Row states: `link_status` open = "Link sent · re-make". Pair names (display name contains " & " or " and ") show a disabled "Make by hand" and no link. Tap Copy link: call issue, then use `navigator.share` with the URL `${origin}/claim/teacher-link/<token>` and a short WhatsApp message, falling back to clipboard copy + a "Copied" toast. Note under the list: "Copy link makes a one-use link, valid 7 days. Making a new link cancels the old one." Failure keeps the list and shows the plain error under the row.
2. Teacher page `/claim/teacher-link/:token`: peek; open = "Is this you?" with the name, "Sign in with your email. We send a 6-digit code. This link works once." Not signed in: send to the existing email-code sign-in and return to the same URL (see how `claimAuthHref` / ClaimLinkPage do it). Signed in: button "This is me" calls redeem. redeemed/already_linked -> go to `/account/t` (the teacher area; the about-you step is a later PR). used/expired/revoked/invalid -> "This link doesn't work any more. Ask the person who sent it for a new one." email_unproven -> ask them to sign in with the email code. taken -> "This profile already has an owner." Typed input is never lost on an error.

## Rules
Phone 390x844 first, 44px targets, no horizontal scroll. Plain words, no jargon. Tests (vitest): flag off = routes absent; list render with 3 rows incl. pair; copy flow success/failure; claim page each status. No new dependency. Gates: targeted tests, `tsc`, then push once.
PR body: say what the flag does, that it ships OFF, and list the RPC contract above. Last commit subject ends with [worker-done <ticket>].
