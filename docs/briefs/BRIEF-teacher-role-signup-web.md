# BRIEF: list the new teacher after the profile check saves (S3b, Website repo)

Branch: claude/teacher-role-signup-web. New switch VITE_ENABLE_TEACHER_ROLE_SIGNUP, default OFF. Model: Sonnet.
Size: 5 files, 250 lines
Design: none (one RPC call plus two short notices; section D of https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed is frozen)

## Why
The profile check (src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx, switch VITE_ENABLE_TEACHER_PROFILE_CHECK) fills name, city, photo and role, but it never creates the public `teaching` role row. So a new sign-up who ticked Teacher still is not on /teachers. The admin PR (S3a, branch claude/teacher-role-signup-db) adds the RPC `public.ensure_my_teaching_role_v1()` returning jsonb `{status: ...}`. It is applied to prod before you are dispatched.

## What to build
1. flag.ts (same folder): `isTeacherRoleSignupOn()` = `import.meta.env.VITE_ENABLE_TEACHER_ROLE_SIGNUP === 'true'`. Add `VITE_ENABLE_TEACHER_ROLE_SIGNUP=` to .env.example next to the other TEACHER lines, with an expiry comment: remove switch and old code by 2026-12-29 (release + 14 days, sign-in flow).
2. A small helper `ensureMyTeachingRole()` (new file in the same folder, or src/lib if an RPC wrapper pattern exists there: grep how saveMyDancerProfile calls supabase.rpc and copy it). It calls `supabase.rpc('ensure_my_teaching_role_v1')`, returns the status string. Any thrown error or unknown status maps to `'error'`. Never throws.
3. In TeacherProfileCheck.tsx `save()`: ONLY when the switch is on, AND only after `saveMyDancerProfile` succeeded AND the re-check says `complete`, call the helper once (this is the only caller: do not call it on area open, on page load or from any other place; there is no backfill for old sign-ups). Then `onSaved(cityName, status)`.
4. Result handling (switch on only):
   - `created` or `exists`: banner as today ("You are on the Teachers page. ...").
   - `not_teacher` (intent has no Teacher): no listing happened, so do NOT show the "You are on the Teachers page" sentence. Show the area as today without that banner.
   - `possible_duplicate`: the role was NOT given. Show a notice (role="status") in place of the green banner: "Your profile is saved. We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them." with a Message us link built with the existing `dancerMessageUsUrl` (add a new message constant in src/lib/contactLinks.ts next to PROFILE_HELP_MESSAGE; plain words, no names). Typed input is already saved and stays.
   - `incomplete`, `error` or anything else: notice "Your profile is saved, but we could not put you on the Teachers page yet. Message us and we will sort it." with the same Message us link. Never blank, never lose what was typed.
   - With the switch OFF nothing changes at all: the helper is not called, the banner is as on main.
5. Tests (vitest, next to the existing TeacherProfileCheck.test.tsx; mock the RPC): switch off = RPC never called; switch on + complete + `created` = called once, banner; `possible_duplicate` = notice, no green banner; `error` (reject) = notice, saved flow not broken; re-check says incomplete = RPC not called; double tap calls it once.

## Rules
- Do not touch the dancer-app module (isolation rule c): inline anything you would import from it.
- Copy: plain, warm, short words, no jargon. Message us links open in a new tab with rel="noreferrer".
- No change to any other file's behaviour. knip must stay clean (no unused exports); add a row to src/components/ui/__tests__/pickerAccessibleName.test.tsx only if you add a picker (you should not).
- Phone check 390x844 with switch on: banner and both notices wrap, no horizontal scroll.

## Done when
PR from claude/teacher-role-signup-web with body sections `## Verified` (Shapes surveyed / Checks run / NOT verified), `## Phone QA`, `## Not verified`. Write docs/handover/teacher-role-signup-web-HANDOVER.md (5 lines). Push once. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
