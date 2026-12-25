# Who still needs what: must-answer questions, then "Not now" (website, owner approved "Build this")

Brief-version: 2

## What main lacks
- changes: per-question counting steps -- grep: q_nationality
- changes: must-answer partner question and Not now screens -- grep: looking_for_partner

## Files
- src/modules/setup-profile/, src/modules/raffle-win/, src/modules/dancer-app/, src/pages/FinishProfile.tsx
- src/lib/trackAuthStep.ts, tests/, docs/handover/who-needs-what-screens-v3.md


Branch `claude/who-needs-what-screens` (open PR #3652, keep it: one branch, one PR). Merge `origin/main` first.
Screen design (mockup): branch `draw/who-needs-what` @ 5b9c6ff1c. `src/modules/setup-profile/MoreQuestions.tsx` and `src/modules/raffle-win/profile/WinnerExtraStep.tsx` on that branch ARE the approved screens: move those exact files over (small additions only, no rewrite). `src/pages/DrawWnw.tsx` shows order, titles, lead lines, button reasons and input settings: copy its words exactly. Do NOT bring DrawWnw, its route, the AppChrome drawing lines or StopEmailsView.

## Rule (replaces the older seven-answer rule already on this branch)
- MUST answer (no "Not now"): photo, first name, city, lead/follow, nationality, start year ("I don't dance yet" counts), looking for a partner yes/no, WhatsApp (only when the read says `whatsapp_applies`).
- CAN SKIP, one per screen, after the musts, in this order: languages, dance styles, bio, Instagram, surname, phone, display name, favourite songs, achievements, Facebook, website. "Not now" writes nothing and wipes nothing.
- Partner "Yes" then asks kind, role and years as the dancer app does today (modelV3 lists).
- Ask only what is missing. A member missing one must is asked only that one. Extras are asked only right after sign-up; a member sent back for a missing must gets musts only.
- Organiser making or claiming a page: musts only, and only AFTER the page shows.
- Half-typed song or achievement: Continue adds it.
- Gates stay at the four they use today. Do not change who is blocked or who is shown.
- Apply in every place this branch already asks: `/finish-profile`, "Set up my profile", dancer-app `/app/onboarding` and `/app/welcome` (all variants). One question flow only (reuse `useMoreQuestions` / `MoreQuestionsFlow`).
- Raffle winner: every detail this branch already requires before locking a night stays required (start year, surname, Instagram or the "I don't have it" tick, phone, styles, bio, plus nationality and languages). Raffle entry stays phone-only.
- After the musts, the Going or rating the person tapped happens by itself, on every route.
- A typed website or Facebook value must be safe to open wherever it is shown as a link (reuse the existing link sanitiser).

## Saving (database contract, built in admin PR #3726, applied before this merges)
- `my_profile_finish_save_v2(p_payload)` takes 12 more keys: `looking_for_partner`, `partner_search_role`, `partner_practice_goals`, `partner_years_min`, `partner_years_max`, `whatsapp`, `show_whatsapp_publicly`, `display_name`, `favorite_songs`, `achievements`, `facebook`, `website_url`. Names and types are those `save_my_dancer_profile_v2` already takes. `partner_details` is refused.
- The read returns all of them plus `whatsapp_applies`. `looking_for_partner` is `null` until answered; a stored yes or no counts as answered.
- "Empty never wipes". WhatsApp from a non-teacher/DJ/organiser returns `whatsapp_not_allowed`.
- "Finished" is the server list (`profile_missing_v2`): the MUST keys. The app must never say finished while the server says missing, and no screen may loop.
- Check every website caller of the profile save functions: an untouched form that sends `looking_for_partner: false` marks the question as answered. Send the key only when the person answered.

## Findings from the database review (must handle)
- The dancer-app partner screen compares "No" with the stored default `false` and sends nothing (`OnboardingV3.tsx` near 561, `modelV3.ts` near 192, `api/rpc.ts` near 293), so the person stays unfinished. Always send the explicit answer, yes or no.
- `show_whatsapp_publicly: false` from a plain dancer gets `whatsapp_not_allowed` and the whole save fails: send WhatsApp keys only when `whatsapp_applies` is true.
- For "or more" partner years send `partner_years_max: null` together with the minimum.

Size: 25 files, 2000 lines

## Six situations
- Signed out: sign in, back to the same step.
- No signal: typed value stays, Retry.
- Reload or Back: saved answers are kept.
- Second save: same value, no double.
- Account type: WhatsApp only when `whatsapp_applies`.
- Off or not loaded: never treat as unanswered; a failed or slow read lets the person carry on, the raffle page shows Retry.

## Counting (new)
With `trackAuthStep`: for each question screen send step `q_<name>` with outcome `shown` when it appears, `ok` when answered and saved, `skipped` on "Not now". Names: `q_nationality, q_year, q_partner, q_whatsapp, q_languages, q_styles, q_bio, q_instagram, q_surname, q_phone, q_display, q_songs, q_achievements, q_facebook, q_website`. Add these steps and the outcomes `shown`, `skipped` to the lists in `src/lib/trackAuthStep.ts` and to `tests/fixtures/auth-funnel-contract.sql` so the contract test matches. The SQL side ships separately in admin; a refused call is already swallowed. One `shown` per screen per visit.

## Six situations (test each that applies, report each)
Signed out: sign in, back to the same step. No signal: typed value stays, Retry. Reload or Back: saved answers kept. Second save: same value, no double. Account type: WhatsApp only when `whatsapp_applies`. Not loaded: never treat as unanswered (a failed or slow read lets the person carry on; the raffle page shows Retry).

## Saves: what can go wrong (one test each)
Upload fails; half the fields save; empty box wipes an old value; loop between app and server; unsafe return address; unsafe typed link.

## Done
Typed input is never lost on an error. Every skip screen has "Not now" and it changes nothing stored. A winner cannot reach the lock with a required detail empty. Nothing spills sideways at 320 wide. Run the tests, typecheck and the checks CI fails most before the last push. Write handover `docs/handover/who-needs-what-screens-v3.md` with the PR body (plain words) and report the head SHA. Never merge, approve or apply.
