# Handover: course for everyone, wiring A (start to Preview)

PR #3975, branch `claude/course-everyone-wire-a`, flag `courseEveryone` (off).

## Done
`/add-course` in `src/modules/organiser/course/`:
- `screens.tsx`, `course.css`: draw only. `answers.ts`: what a course is.
- `step.ts`: screen order and every tap, pure.
- `CoursePage.tsx`: phone draft, Back, sign-in, pictures, reads.
- `reads.ts`: the two reading functions, refusals, what fills in. `photo.ts`: shrink and QR. `phoneDraft.ts`: storage.

## For job B
- `<CoursePage onPublish={(draft) => ...} />`: called only with no gap and no past date. `draft.key` is the `p_draft_key` of `course_everyone_save_v1`.
- `a.days` counts from Monday = 0; the server's `day_times` counts from Sunday = 0. Use `classes(a)` for the dates.
- `a.venueId` empty = a typed venue: `a.venue` with `a.vpost`.
- The course photo is `keptPhoto(draft.photoFrom)`.
- The screens after Publish (`email`, `page`, `pick`, `live`, ...) are in `screens.tsx` but not in `SCREEN_IDS`.
- Not refused yet: the same start and end time. The drawing has no words for it.
- Home button: "Carry on" when `loadDraft()` is not empty.

## Before the flag goes on
Build once with it on and run `check:lazy-route-css` and the budgets: with it off this chunk is not built.

## Checks
See the PR body.

## PR body
This session could not edit the description of #3975 (`gh pr edit` is refused, `gh api` is off limits): paste `docs/handover/course-everyone-wire-a-pr-body.md` over it. Until then its TO FILL lines hold the PR.

tsc run on the final code: 0 errors in branch files.
