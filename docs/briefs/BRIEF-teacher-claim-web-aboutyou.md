# BRIEF: teacher claim, Website part 2 (about-you + photo/city step), flag off

Repo 123constante/bachata-website. One PR as the bot, max 5 files / 400 lines, stop after the push and report. Do NOT merge or approve. `git fetch` and branch off `origin/main`; verify every filename there (local checkout is stale). Gate behind the same NEW switch as part 1: `teacherAdminClaim` (env `VITE_ENABLE_TEACHER_ADMIN_CLAIM`, default off). If part 1 is not merged yet, add the flag line yourself in the same style and say so (one of the two PRs will rebase). Part 1 owns the admin list and `/claim/teacher-link/:token`; you do NOT touch those.

Size: 4 files, 380 lines.

## Goal
After a teacher claims their profile they land on `/account/t`. A claimed teacher with no bio/photo/city sees a one-screen "Tell students about you" then a "photo and city" step; the public teacher page stays hidden until both photo and city exist (baseline rule, see `supabase/migrations_archive` baseline lines about teacher public hide; do not change it, only tell the teacher why).

## Existing code (read first)
- `src/modules/organiser/claim-link/AboutYouScreen.tsx` + `aboutYouModel.ts`: the organiser version. It saves with `save_my_about_you_v1`, which works ONLY for organiser claimants. Do NOT use it for teachers.
- Teachers save with `save_my_dancer_profile_v2` (client wrapper in `src/modules/dancer-app/api/rpc.ts`; look at `src/modules/dancer-app/screens/edit/` for the field keys it accepts: bio, instagram, website_url, whatsapp, show_whatsapp_publicly, hide_surname_publicly, avatar/photo, city). Verify each key against the RPC on prod (read-only Supabase connector) before use.
- The teacher area `/account/t` and details `/account/t/details` (`src/modules/areas/`).

## Screens (mockup v4: https://claude.ai/artifact/Fmob4magSvmqe4RPZgwwix screens 3 and 3b; clone literally incl. copy and fields; real site tokens, not the stand-in CSS)
3. "Tell students about you": name shown, short bio, Instagram, website, WhatsApp, email (read-only, from sign-in), checkbox "Show my contact details on my public page", checkbox "Hide my surname on my public page". WhatsApp: if the account already has a phone/WhatsApp (dancer_profiles.whatsapp or phone, or person.contact_phone; NEVER organiser_profiles.contact_phone, that is a business line) SHOW it with "We found this number on your account. Is it your WhatsApp for students?" and buttons "Yes, use it" / "Use a different one". Never filled in without the teacher's tap. Nothing found = empty box, typed once and remembered. Show-publicly default OFF. City/languages/dance role are NOT on this screen.
3b. "Last step: so students find you": photo (use the existing upload component) and city (existing city picker). Copy: "Your public page stays hidden until you add both a photo and a city." Button "Show my page". Photo upload failure keeps everything typed.
After save go to `/account/t` with a plain "Your page is live" or "Your page is hidden: add a photo and city" line. Entry point: show the step from `/account/t` when the profile is missing bio, photo or city (a banner card "Finish your page"), never forced.

## Rules
Phone 390x844 first, 44px targets. Plain words. Typed input is never lost on any error (keep state, show retry). Tests: model tests for the contact autofill rule (organiser phone never used; confirm required), save args, refusal messages; flag off = no banner. Push once; PR body says it ships OFF and lists the RPC keys verified. Last commit subject ends with [worker-done <ticket>].
