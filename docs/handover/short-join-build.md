# Handover: the short join (finished build, two owner points open)

Branch `claude/short-join-draw`, PR #3867. Briefs: branch `brief/short-join-draw`, `docs/briefs/BRIEF-short-join-build.md`
and `BRIEF-short-join-build-2.md`. Tickets dt_3dfc157a7a31, dt_b930c5a894c6. The PR title and body are still the drawing's:
the orchestrator writes them.

## Waits on the owner: WhatsApp for new DJs and organisers
Checked read-only on the live database, 2026-12-29. `my_profile_finish_save_v2` raises `whatsapp_not_allowed` unless
the account has an active `teaching` or `djing` role or an organiser seat, and `set_my_role_intent_v1` grants none.
Nothing was built for it: the join asks WhatsApp only when the server lists it. Two ways on: an admin-repo migration that
lets a stored intent count, or keep asking it once the role is on (what happens now).

## Decision to put in the PR
A member who has the four but lacks a required answer, signing in towards an invite, claim, door or organiser page, is still
not stopped at sign-in (`askSkips` in resumeOnSignIn.ts unchanged). They are asked at /app/welcome or /finish-profile.

## What the build does
- Join = name, city, lead, photo; then the server's missing list; then "You're in". Counter "1 of 7", required only.
- Roles are read and saved without a question; a failed save is tried again at the end and on the next visit.
- Teacher intent goes straight to the teacher journey (new order, old half-done journeys moved by `inNewOrder`).
- Partner line goes through `save_my_dancer_profile_v2`. Failed or slow list read: error screen with "Try again".

## Real faults found by the second job, all fixed
1. Reminder link, the four done but the list unread: "Welcome back" said "Left: ." with nothing after it. Now "A few questions are left."
2. The step counter lost its spoken "Step" ("1 of 7"). Now "Step 1 of 7" for screen readers.
3. Years, partner, "Your ideal partner" and styles sat tight to the screen edge in the join: the teacher page's margin CSS
   was not loaded there. `MoreQuestionsFlow` now loads it and uses the same wrapper.
The other red tests were old expectations.

## Where each removed case is covered now
| Old case | Now |
| --- | --- |
| Roles ticks, Continue, stash, stored roles win, failed read | onboardingPosterRoles: same rules, saved with no screen; plus retry at the end, nothing sent twice |
| Roles draft kept over a reload | onboardingPosterDrafts "roles (no question)": stored intent wins, also after a reload |
| "Already listed?" box and its mark | onboardingPosterListed: never shown for any role; the callback leaves no mark |
| Styles, years, partner steps (picks, saves, failures) | onboardingPosterPicks, on the questions after the photo |
| Styles, years, partner drafts | onboardingPosterDrafts "every answer step survives a reload" |
| Bio as step 9 | onboardingPosterPhotoBio and Steps, opened by `?step=bio`; in the join it is one that can be skipped |
| Styles, bio counters `v3_*` | questionCounters: lead and photo as `v3_*`, bio as `q_bio` |
| Styles list "Try again" | Styles are no longer loaded, so signupFixes checks they are there at once; loaded lists: MoreQuestionsFlow.test |
| Teacher ticked, save failed: same question stays | teachDoor: journey still opens, the sign-up note stays for the next visit |
| "Any other way in starts with the roles" | notListedCard: the whole join with its counter |

New: joinChunkFails (questions do not download), editDroppedFromJoin (styles, bio, Instagram, website on /app/me/edit),
reminder link with only musts left, /dancers asks the musts, all four account types with the journey off,
`shortJoinWalk.ts` (browser walk, loaded by the CI spec onboarding.spec.ts; skips there because CI has the switches off).

## Verified
- Unit suite in 4 shards: every failure was one of the network or sandbox cases below. After the last code change the
  1,599 join, setup-profile, teacher and finish-profile tests were run again: all pass.
- tsc run on this commit's code: 0 errors in branch files. knip, isolation, mojibake, integrity, e2e coverage: pass. Build: passes.
- Browser, real app with a mocked server: the whole join at 390x844 and 320x568, no sideways scroll, phone Back inside
  "Your ideal partner", reload, list failed, save failed. 4 of 4 pass.
- e2e with CI's switches: onboarding, photo, reachability, me-edit, dancer-home: 51 pass, 3 fail, the same 3 on main.

## Red here, not from this branch
- `photo.spec.ts` "sign-up photo at ..." x3: fails on origin/main too with the poster look off; passes with it on.
- `npm run lint`: 7 links red with the same output on origin/main in this sandbox (social word, architecture, rpc typing,
  years formatter and its self-test, wallclock, journey grid). The eslint link is skipped then; run alone it gives no new error.
- `check:bundle-budget` cannot read vite.config.ts on main (the `CF_WORKERS` line in `resolve.alias`). With that line out for the
  run: home, event and auth are over budget by the same amounts on main (auth +0.1 KB here), and it stops on a missing
  `dancer-app.tsx` entry. So /app's own first load is NOT measured.
- Unit: integrityCouldNotRun (5) and the live-database contract tests (no key here).

## Not verified
- Real data: no shape survey. Only 10 live profiles have a `created_by`; all 10 lack a basic, a must and WhatsApp.
- A real phone, a real photo upload inside the join, a real account, the preview URL, PR checks (`gh` is not allowed here).
- The teacher journey in a browser in its new order (unit tests only).
- The repo's git hooks did not run: they are not executable in this clone. `/code-review` was not run.
