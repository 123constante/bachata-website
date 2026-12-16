# Handover: claim anyone W1 fix 2 (PR #3352, branch claude/claim-anyone-screen)

Ticket dt_f81a81079273. Brief: `docs/briefs/claim-anyone-w1-fix2.md` (branch brief/claim-anyone-screen, v2).
Fixes the blocker and the major finding of review r2 (`docs/review/3352-r2.md`).

## Done (commit a24d411)
1. `Door.test.tsx`: EmailCodeProof checksum re-pinned to `4aaf38f6...7e64f`; comment names the W1 opt-in `look` prop. Test logic unchanged.
2. `ClaimAnyonePage.tsx`: own used link answered `email_unproven` now sets `mine = 'unproven'` and shows the same
   "Check your email" screen (shared `checkEmail` helper, testid `claim-unproven`). Proving the code re-runs the
   own-link redeem (`mineTry`), which ends in the person's area. Switch off untouched (TeacherLinkClaimPage not edited).
3. New test "own used link, session without email code ..." — fails on the unfixed page (1 failed / 33 passed), passes after.

## Verified
- `npx vitest run src/modules/teacher-claim src/modules/organiser`: 603 files, 18696 passed, 2 skipped.
- tsc run on a24d411: 0 errors in branch files.
- `npm run check:mojibake`: clean.

## Not verified
- No browser walk at 390x844 (needs a signed-in Google/password session plus a used claim link; not available to this worker).
- PR body / labels not edited and PR checks not read: this worker was told not to call `gh api`.
- No prod data survey (the change is a client branch on an existing RPC status; no new data shape).
- `/code-review` skill not run; self-reviewed only.

## Next
- Owner or a reviewer: re-run CI on #3352 and update the PR body's Verified block with the lines above.
