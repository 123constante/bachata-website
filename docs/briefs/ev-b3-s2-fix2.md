# ev-b3 S2 fix2: message sheet opt-in, picker pass-through, merged teacher row

Size: 5 files, 350 lines. PR #3137, branch `claude/ev-b3-s2` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3 claude/review-3137-r2 && git merge origin/main` (main now holds S1, PR #3138: resolve any clash keeping both).
Findings: `git show origin/claude/review-3137-r2:docs/review/3137-r2.md` (the blocking finding and "Follow-ups"). Original brief and frames: `git show origin/brief/ev-b3:docs/briefs/ev-b3-s2.md` and `...ev-b3-s2-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/UnclaimedTeachers.tsx`, `v2/PeopleGroup.tsx`, `v2/SessionSheetV2.tsx`, `v2/people.css`, `v2/__tests__/peopleMatch.test.tsx`.
1. Blocking finding: pass `look="match"` to `InviteReadySheet` in `UnclaimedTeachers.tsx`. Test: flag on, chip tapped, `.pm-sheet` present.
2. `PeopleGroup` passes `look="match"` to the picker only when the session sheet asks for it and `flags.organiserMatchEventPage` is on. `OrgSheet` also uses `PeopleGroup`: it must not change.
3. A teacher shows once: one merged row (face, name, sub-line, chip, Remove) instead of the chip row plus the invite or unclaimed row, and the people block CSS as in the frames. Never lose the Remove action or an invite action.
Flag off keeps today's DOM and words exactly.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.

Design: owner-approved frozen mockup `night-timeline.html`; frames in `docs/briefs/ev-b3-s2-frames.md` on `brief/ev-b3`.
