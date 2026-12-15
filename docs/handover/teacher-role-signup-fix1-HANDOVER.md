# teacher-role-signup-fix1 handover
Done: save() calls ensureMyTeachingRole() right after the profile save and before refetch; status is passed to onSaved only when the re-check is complete (switch on only).
Done: ensureMyTeachingRole retries once after 1500 ms on 'error' (max 2 calls, never throws).
Tests: extended ensureMyTeachingRole.test.ts and TeacherProfileCheck.test.tsx; 43 tests pass in the folder.
Not verified: no real-data survey, no 390x844 browser walk, no PR opened (gh not allowed in this run), full CI chain not run.
tsc run on this branch: see final message.
