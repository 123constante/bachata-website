# Teacher way in, part 1: entry and claim

Branch `claude/teacher-way-in-entry`. Flag `teacherWayIn` (`VITE_ENABLE_TEACHER_WAY_IN`), default off, remove by 2027-01-24.

## Done
- `/teach` (`src/modules/teacher-way-in/TeachPage.tsx`): find, is this you, page taken, email, code. The step is in the address (`?step=&id=`); answers are in `sessionStorage['teach.state']`.
- Home popup, box on live teacher pages (restore and template looks), `/teachers` links.
- Hand-off for part 2: `draft.ts` writes `sessionStorage['teach.draft']`, then goes to `/teach/questions`.

## For part 2
- Add the `/teach/questions` route in `AnimatedRoutes.tsx` and `catchallClientPaths.ts`. Until then a successful claim lands on not-found, so do not turn the flag on.
- `views/Journey.tsx` already holds the later screens (TeachName, TeachYears, TeachList, Finished, UndoClaim). They sit in the knip baseline until used: run `node scripts/check-knip.mjs --update` then.

## For the owner to decide before the flag goes on
1. The "Tell us it is you" screen asks for a few words, but `report_teacher_page_taken_v1` takes only the page id, so the words are never sent.
2. Someone new who taps the link in the email instead of typing the code gets the dancer questions first (`AuthCallback.tsx` exempts only the organiser door). The code path is not affected.
3. "Add your styles" on /teachers opens `/teach` for everyone, as briefed. A signed-in teacher who already owns a page can no longer reach the editor from there.

## State
- PR #3809, opened by the bot with its stub description. The finished text is in `docs/handover/pr-3809-body.md`: `gh pr edit` is refused in the cloud session, so someone must paste it (its two required checks stay pending until then).
- tsc run on the final code: 0 errors.
- CI job results on GitHub were not read (no API access in the session).
