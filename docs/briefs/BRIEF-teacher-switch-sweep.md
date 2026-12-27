# Brief: delete three released teacher switches (website, normal lane, no DB change)

Repo 123constante/bachata-website, branch `claude/teacher-switch-sweep`, from fresh origin/main. One branch = one PR.

## Why
Released 2026-12-15 and on for everyone since (SWEEP P472, due 2026-12-29). A new teacher sign-up job builds on the result, so it goes first.

## Task
Delete `VITE_ENABLE_TEACHER_PROFILE_CHECK`, `VITE_ENABLE_TEACHER_ROLE_SIGNUP`, `VITE_ENABLE_TEACHER_CLAIM_SIGNUP`: the flag files or constants, every branch for the OFF state, the `.env.example` lines, CI/workflow or playwright env lines, and off-state tests. Keep the ON behaviour exactly. Find users with a repo-wide search for the three names and for the exported constants (for example `TEACHER_CLAIM_SIGNUP_ENABLED`, `modules/areas/teacherProfileCheck/flag.ts`, `modules/teacher-claim/claimSignupFlag.ts`).

No visible change. No new behaviour, no tidying beyond the dead branches.

## Gates
Every CI job that applies run locally and green; tests of the ON behaviour still fail if it breaks. PR body from the template with a Verified / Not verified block. Vercel env variables are removed by the lead after merge; list them in the PR.

Brief-version: 2
Size: 15 files, 600 lines

## Six situations
- Signed out: n/a because this only deletes switches and the live behaviour does not change
- No signal: n/a because this only deletes switches and the live behaviour does not change
- Reload or Back: n/a because this only deletes switches and the live behaviour does not change
- Second save: n/a because this only deletes switches and the live behaviour does not change
- Account type: n/a because this only deletes switches and the live behaviour does not change
- Off or not loaded: n/a because this only deletes switches and the live behaviour does not change

## What main lacks
- changes: the three released teacher switches and their off branches are removed -- grep: VITE_ENABLE_TEACHER_CLAIM_SIGNUP

## Files
- src/modules/areas/teacherProfileCheck/
- src/modules/teacher-claim/
- src/pages/Auth.tsx and every file the repo-wide search names
- .env.example, related tests
