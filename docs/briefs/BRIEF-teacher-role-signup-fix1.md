# BRIEF: teacher role at sign-up, fix before switch-on (S3b fix1, Website repo)

Branch: claude/teacher-role-signup-fix1. Existing switch VITE_ENABLE_TEACHER_ROLE_SIGNUP (stays OFF, no new switch, expiry 2026-12-29 unchanged). Model: Sonnet.
Size: 2 files, 80 lines
Design: none (no visible change: order of one call and one automatic retry; frozen section D of https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed)

## Why
Opus review docs/review/3273-r1.md found two things in src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx `save()`:
N1: ensureMyTeachingRole() is awaited AFTER `completion.refetch()` and `resetDancerGate`. The parent re-renders and opens the area first, so the banner or duplicate notice pops in late, and a person who leaves early never sees the duplicate notice.
N2: if the call fails once (network), the check never shows again, so the teacher is never listed.

## What to build (switch ON path only; switch OFF must stay byte-identical in behaviour)
1. N1: in `save()`, when the switch is on, call `ensureMyTeachingRole()` right after `await saveMyDancerProfile(body)` succeeded and BEFORE `completion.refetch()`. Keep its result in a local const. After the re-check: if `fresh.status === 'complete'` then `onSaved(cityName, status)` with that stored status; otherwise `setRecheck(...)` as today and drop the status (the call is idempotent; the next save calls it again). Switch off: status stays null, nothing is called.
2. N2: in src/modules/areas/teacherProfileCheck/ensureMyTeachingRole.ts, when the first answer is `'error'`, wait 1500 ms and call once more (idempotent on the server); return the second answer. Never more than 2 calls, never throws. Keep the existing "Message us" notice for a final `error`.
3. Tests (extend ensureMyTeachingRole.test.ts and TeacherProfileCheck.test.tsx, vitest, mock the RPC, fake timers for the wait): first `error` then `created` = returns `created`, 2 calls; `error` twice = `error`, 2 calls; order test: RPC called before refetch; re-check not complete after RPC `created` = no `onSaved`, no banner, form stays with typed answers; switch off = RPC never called; double tap still calls once.

## Rules
- No other file's behaviour changes. knip clean (no unused exports). No raw Unicode punctuation in JSX.
- Do not touch the dancer-app module (isolation rule c).

## Done when
PR from claude/teacher-role-signup-fix1 with body sections `## Verified on real data` and `## Phone QA` filled in (no TO FILL lines left; say honestly what is not verified). Write docs/handover/teacher-role-signup-fix1-HANDOVER.md (5 lines). Push once. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
