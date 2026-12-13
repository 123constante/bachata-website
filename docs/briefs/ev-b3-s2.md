# ev-b3 S2: people picker, invites, messages

Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/ev-b3-s2-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A control that cannot work is disabled with a reason. Saving an untouched sheet sends no command.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame in `docs/briefs/ev-b3-s2-frames.md` (18): which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/PeoplePickerScreen.tsx`, `v2/ClassInvites.tsx`, `v2/UnclaimedTeachers.tsx`, new `v2/people.css`, new `v2/__tests__/peopleMatch.test.tsx`.
Match the picker, invite wording, message sheet layout and the claim chip ("Profile not claimed yet" state as drawn). Cap and fail wording already match: keep them.
`PeoplePickerScreen` is also used by `screens/HeadlinersScreen.tsx` and `v2/TeamPickerScreen.tsx`, and `ClassInvites` by `r4/R4Home.tsx`: those screens must not change. The session sheet itself belongs to another brief (S1): do not edit `v2/SessionSheetV2.tsx`.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
