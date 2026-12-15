# Handover: teacher role at sign-up (S3b, web)
- Done: switch VITE_ENABLE_TEACHER_ROLE_SIGNUP (flag.ts, .env.example, expiry 2026-12-29); ensureMyTeachingRole.ts (never throws); TeacherProfileCheck.save() calls it once, only when on + saved + re-check complete; SavedNotice shows banner / nothing / two Message us notices; TEACHER_LISTING_MESSAGE in contactLinks.tsx.
- Tests: 39 pass in src/modules/areas/teacherProfileCheck (7 new flow tests + 9 helper tests). tsc run on this branch: 0 errors. check:mojibake clean. eslint: 0 errors on touched files.
- Not verified: 390x844 phone walk (no signed-in session with the switch on here), knip, full pre-ship, real RPC against prod (S3a must be applied first).
- Next: open the PR (gh not used in this run), owner turns the switch on in Vercel after S3a is live, walk the notices at 390x844.
- PR body labels (## Verified on real data / ## Phone QA) still to write; Phone QA: Sizes checked 390x844 NOT done.
