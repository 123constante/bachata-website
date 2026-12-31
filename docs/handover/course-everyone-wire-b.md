# Handover: course for everyone, wiring B (publish, Live and after, header button)

Branch `claude/course-everyone-wire-b`, flag `courseEveryone` (off). PR body: `docs/handover/course-everyone-wire-b-pr-body.md`.

## Done
In `src/modules/organiser/course/`:
- `publishModel.ts`: answers to `p_draft`, every refusal to a screen and words. Pure.
- `publishApi.ts`: the calls. None throws; no answer is `no_reply`.
- `usePublish.ts`: the order, the lock, retry, resume after a reload, what is left after going live.
- `step.ts`, `phoneDraft.ts`: new screens; `pub` (progress) and `live` (the course that went live) in the draft.
- `CoursePage.tsx`, `screens.tsx`: wiring, Live, level, teacher, drafts, share.
Outside it: `NavV3Bar.tsx` (fifth button), `CourseCarryOn.tsx` on the home page, the mockup and its walk.

## Left
0. The pull request is NOT open: this session may not (`gh pr create` is refused, `gh api` is off limits). Open it with the PR body file as its description, then add the preview address.
1. Run the CI steps the PR body lists as not run; build once with the flag on.
2. Walk in the running app: two pages, "same place?", level and teacher, Not finished yet, home "Carry on".
3. Owner's choice: another teacher from Live needs a server change (the details call takes only "I teach it").
4. Server: a call to delete a `course_everyone_drafts` row, for "Throw away".

## Traps
- The app's security policy blocks a stand-in server: use `bypassCSP: true` in the test browser.
- The page photo, single class times and the raffle are sent after publish; the save has no place for them.

tsc run on the final code: 0 errors in branch files.
