# BRIEF: teacher onboarding, check screen fixes before switch-on (fix2a, Website repo)

Branch: claude/teacher-onboarding-fix2a. Existing switches VITE_ENABLE_TEACHER_PROFILE_CHECK and VITE_ENABLE_TEACHER_ROLE_SIGNUP (both stay OFF, no new switch). Model: Sonnet.
Size: 4 files, 200 lines
Design: none (wording fix only; frozen sections B and D of https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed)

## Inventory first
Before editing, write docs/handover/INVENTORY.md listing every field, state and option on the touched screen (file:line cited, GAPs listed) and end it with a coverage count (N of N covered). Then build.

## Why
Opus review of the walked previews found, in src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx:
F1: the teaching role is only requested inside the check's save(). A teacher who finishes the profile anywhere else (the dancer check on /account/o, /finish-profile, the edit screen) opens the teacher area already complete, the check never runs, ensure_my_teaching_role_v1 never runs, so they are never listed on /teachers.
F4: EXISTING_TEACHER_NOTE always says "Add a photo". When the missing field is city, name or role, it must name what is really missing.

## What to build
1. F1 (only when isTeacherRoleSignupOn()): in TeacherAreaWithCheck, when completion.status === 'complete', call ensureMyTeachingRole() ONCE per mount (useRef guard; ignore a re-render; never throws; ignore the result and show nothing). Only after the check screen was not shown. The save() path stays as it is (it already calls it). Switch off: no call at all.
2. F4: build the one-line note from the real `missing` list: one missing field -> "One thing is missing. Add your photo to keep using your teacher area." for avatar_url, "... Add your city ..." for based_city_id, "... Add your first name ..." for first_name, "... Choose your role ..." for dance_role. More than one is the new-teacher form (unchanged). Use the existing LABEL map. Keep the existing testids.
3. Tests (extend TeacherProfileCheck.test.tsx and ensureMyTeachingRole.test.ts, vitest, mock the RPC): complete + switch on = RPC called once even after a re-render; complete + switch off = never; incomplete = not called by the mount path; each single missing field shows its own wording; photo wording unchanged.

## Rules
- Switch OFF must stay byte-identical in behaviour. knip clean (no unused exports). No raw Unicode punctuation in JSX (use entities). Dancer-app module untouched (isolation rule c).
- Do not touch Auth.tsx or the teacher-claim module (another worker owns them).

## Done when
PR from claude/teacher-onboarding-fix2a with body sections `## Verified on real data` and `## Phone QA` filled in (no TO FILL lines left; say honestly what is not verified). Write docs/handover/teacher-onboarding-fix2a-HANDOVER.md (5 lines). Push once. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
