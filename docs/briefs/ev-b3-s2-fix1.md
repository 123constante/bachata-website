# ev-b3 S2 fix1: picker and invite look is opt-in, CSS to frames

Size: 5 files, under 400 lines. PR #3137, branch `claude/ev-b3-s2` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3 claude/review-3137-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3137-r1:docs/review/3137-r1.md`. Original brief and frames: `git show origin/brief/ev-b3:docs/briefs/ev-b3-s2.md` and `...ev-b3-s2-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/PeoplePickerScreen.tsx`, `v2/ClassInvites.tsx`, `v2/UnclaimedTeachers.tsx`, `v2/people.css`, `v2/__tests__/peopleMatch.test.tsx`.
1. Finding 1: the new look is opt-in by prop (`look?: 'match'`) on the picker and on `InviteReadySheet`, never switched by the global flag alone. Headliners, create flow, Home and OrgSheet stay exactly as on main (test it). `ClassInvites` passes it on. The `SessionSheetV2` / `PeopleGroup` pass-through is a later brief: do not edit those.
2. Finding 3: hide the dashed "Invite a teacher who isn't on the site" button in the new look.
3. Finding 4: all four CSS points.
4. Finding 5: `PM_COPY` is not exported (knip).
Finding 2 (duplicate teacher row) is the later brief: leave it.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.
