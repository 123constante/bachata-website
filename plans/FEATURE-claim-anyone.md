# FEATURE: claim link for anyone (2026-12-16)
Owner: "Invite anyone to claim their admin-made profile with one WhatsApp link." No approval step: sending the link is the approval.
Scope (owner "Small"): upgrade the live page. No admin People button, no Undo, no Claimed list (wrong claim = fixed by hand in admin).
Base: live teacher claim link (website src/modules/teacher-claim/). Switch VITE_ENABLE_CLAIM_ANYONE, expiry 14 days, off.

## Journeys
Admin
1. People waiting > search > Copy link / share sheet > paste in WhatsApp. Cancelled share copies instead.
2. Same person again > new link, old one stops (even if the old one was already sent).
3. Non-admin or signed out on the list: sign-in, then "Page not found". Back returns to the previous admin page.
Recipient (dancer, DJ, teacher; organisers have no way in)
4. No account: WhatsApp > claim screen > Create account > email code > back > This is me > their area.
5. Account, signed out: WhatsApp > Sign in > code > This is me > their area.
6. Signed in: WhatsApp > This is me > their area.
7. Signed in without an email code: "Check your email" > code > claim finishes by itself.
8. Friend got it forwarded: closes page, link stays open. A friend who taps This is me does get the profile (accepted).
9. Own used link again: sent to their area (today always the teacher area).
10. Used / replaced / expired / mistyped link: "Link not working" + way home.
11. Account already holds a profile: "Profile already linked", link stays open.
12. Back or closing mid sign-up: the WhatsApp link still works until used.
13. Profile claimed, archived or merged after sending: refused on tap, nothing claimed.
Area after claim: teaching = /account/t, else DJ = /account/dj, else /account/dancer.

## Data sources (admin origin/main)
- admin_unclaimed_teachers_v1: admin only; claimed_by null, no auth user, not archived, active, TEACHING ROLE ONLY; search = display name; sort upcoming classes then name; limit 200. Prod: 126 unclaimed by the new rule.
- admin_issue_teacher_claim_link_v1: teaching check (drop); pair refused (keep); 7 days; revokes earlier links.
- peek_teacher_admin_claim_link_v1 (latest 20270325210000): anon; name + city only when open; does NOT check claimed. Add roles, photo, DJ name.
- redeem_teacher_admin_claim_link_v1: email-code proof; teaching check (drop); 10 bad tries an hour. Link merges the claimer's own new profile: claimer's filled fields win.
- Stub profile is kept (not archived) if it holds a role the claimed profile lacks.
- Sign-up from a claim link pre-ticks TEACHER (auth-otp-routing.ts withTeacherRole, Auth.tsx:206). Wrong for DJ/dancer.
- DJ names: dj_role_details.dj_name by person_id (7 of 126). dj_profiles ids do not match: do not use.
- Roles (prod 2026-12-16): teaching 59, dancing+teaching 30, all three 20, dancing+djing 7, djing 3, dancing 3, rest few. No name: 0.

## Database rule
Switch is website only. New list = new function (v2 or new name); v1 stays as is, so switch off shows teachers only.
Peek gains keys only (old page ignores them). Issue/redeem role drop is safe: the old page lists teachers only.

## Grid ("cancelled" struck for all rows: a cancelled link is a dead link)
| screen | empty | one | many >100 | past | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|
| People waiting | mocked | mocked | mocked | mocked (expired) | mocked | mocked | mocked | mocked (busy) |
| Claim + dead states | mocked (no photo/city) | mocked | n/a: one person | mocked (expired, used, replaced) | mocked | mocked | mocked (unproven) | mocked |
| Sign-up / code (/auth) | n/a: existing screen | n/a: existing | n/a: one person | n/a: existing | n/a: existing | n/a: existing, keeps input | n/a: public | n/a: existing |
| Area after claim | n/a: existing areas | n/a: existing | n/a: one person | n/a: no dates shown by this job | n/a: existing | n/a: existing | n/a: signed in by now | n/a: existing |

## Silent decisions (defaults)
- Sign-up from a link ticks the profile's own roles (teaching, DJ, dancing), not always Teacher.
- New account's typed name/photo replace admin's where filled (as live today). Stored data.
- Page title and breadcrumb "People waiting"; address unchanged. Rows show roles; non-teachers no class count.
- Search matches display name and DJ name. Sort unchanged. Over 200: first 200, search reaches the rest.
- Link one use, 7 days. Links already sent keep working. Claim address keeps "/claim/teacher-link/".
- WhatsApp: "Hi {first name}, your profile is on Bachata Calendar. Tap to make it yours: {link}".
- Claim screen: photo, name (DJ name if set), roles, city. Hidden surname stays hidden. No photo = dashed circle.
- Pair profiles stay "Make by hand". No "teacher" wording for people who do not teach.
- "Too many tries. Try again in an hour." No name = "This person". Description "Claim your profile on Bachata Calendar."; search label "Search people".

## Done
1. A DJ or dancer with no teaching role gets a link and claims the profile.
2. The claim screen shows the right photo, name and roles before sign-in.
3. A DJ who signs up from a link is not made a Teacher and ends with one profile.
4. After claiming (or re-tapping the used link), the person lands in the area for their role.
5. A used, replaced or expired link says so and claims nothing.
6. Searching "Lobo" finds DJ Lobo.
7. A wrong or late email code shows a message; typed input is never lost on any error.
8. Switch off: list and claim screen behave exactly as today.

## Failure list (builder tests each)
Two people open one link; new link made while the person is signing up; account already linked; profile claimed, merged or archived after sending; rate limit hit.

## Stored data (owner flag)
Claim links a real account to a profile and merges the claimer's new profile into it.

## Build plan (owner 2026-12-16 "Build this: Pro"; mockup approved and frozen)
- DB first (admin repo): issue/redeem drop the teaching check; peek (open links) and redeem also return roles; new list function (v1 untouched).
- One switch VITE_ENABLE_CLAIM_ANYONE (14 days, off) replaces VITE_ENABLE_TEACHER_CLAIM_SIGNUP (live now): switch off must still show today's Create account.
- Sign-up role pre-tick comes from the server peek, not URL text. Route after claim uses redeem's roles.
- Test: DJ-only sign-up ends with one profile and no teaching role.
- Wrong claim hand-fix: admin_unlink_account_from_dancer_profile_v1 (restores fields_before).

## Worker notes (2026-12-16, read from code; verify before use)
Applied DB: admin origin/main `supabase/migrations/20270327000000_claim_link_anyone_v1.sql`.
- `admin_unclaimed_people_v1(p_search text)` -> `{total, people:[{profile_id, display_name, dj_name, city_name, has_photo, roles, is_pair, upcoming_classes, link_status, link_expires_at}]}`.
- peek adds `roles`, `photo_url`, `dj_name` (null unless open). Redeem success adds `roles` (teaching, djing, dancing).
- Issue refusal text is still `invalid_payload: not_unclaimed_teacher`.

Split (new files, so switch off stays as today). Switch `VITE_ENABLE_CLAIM_ANYONE` (.env.example + flag file like `src/modules/teacher-claim/claimSignupFlag.ts`).
- Foundation first (flag + typed api for peek/redeem/list), so W1-W3 do not clash.
- W1 claim screen: new page beside `TeacherLinkClaimPage.tsx`, chosen by the switch; area by roles (teaching /account/t, else DJ /account/dj, else /account/dancer), also for own used link. Route `AnimatedRoutes.tsx:292`.
- W2 sign-up pre-tick from peek roles: `Auth.tsx:204-209`, `AuthCallback.tsx:265-267` (skip "Already listed?"), helpers `lib/auth-otp-routing.ts:268-276`.
- W3 People waiting: new page beside `AdminTeachersUnclaimedPage.tsx`, route `AnimatedRoutes.tsx:291`; breadcrumb `lib/breadcrumbs/siteIa.ts:83` says "People waiting" only with switch on.
- Screens: `plans/spec-claim/*.md` (UTF-8). Each worker: max 5 files / 400 lines; every build brief needs `Size:`, `Design:` and an "Inventory first" step (INVENTORY.md, coverage count).
