# ev-b3 S2 fix 3: team list and add-teacher button (PR 3137)

Size: 3 files, 60 lines
Design: owner-approved frozen mockup `night-timeline.html`; frame s32 text and CSS in `docs/briefs/ev-b3-s2-frames.md` on this brief branch.

Branch `claude/ev-b3-s2` (head 5c8be691). Read this with `git fetch origin brief/ev-b3-s2 && git show FETCH_HEAD:docs/briefs/ev-b3-s2-fix3.md`. Never run `gh api`. All paths are under `src/modules/organiser/p3`. Flag off (`organiserMatchEventPage`) stays exactly as today.

## Fix
1. `v2/PeopleGroup.tsx` (about line 44): with the new look on, the teacher picker goes straight to `PeoplePickerScreen` and skips `TeamPickerScreen`, so "On your team" is gone (`organiserPickerList` is ON in prod). Remove that first branch; `TeamPickerScreen` already passes `look` through.
2. `v2/PeopleGroup.tsx` (about line 101): in the new look, "+ Add a teacher" must match frame s32: dashed border, 48px tall, radius 16, centred, bold. Put the CSS in `v2/people.css`.
3. Keep `PeopleGroup.tsx` line endings as they are on `main` (the last commit switched them, so the diff shows 280 lines for about 25).

## Test
Add one case: new look on and `organiserPickerList` on shows "On your team" first.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
