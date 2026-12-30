# Courses, web job 2: hand-over (PARTIAL)

Branch `claude/courses-make-draw`, PR #3872 (stays a draft). Brief: `docs/briefs/courses-make-web-2.md` on `brief/courses-make-web`.
Stopped at the context limit. The code of all ten points is in; the walks, the picture comparison and part of the tests are not.

## Done
- Step 1 (`CreateStepsV2.parts.tsx`): the four choices with "Not finished yet" rows, the page line, the two server limits and the helper stop. An event already on the site, and the admin way in, keep `WhatAndWhen`.
- `create?at=course&o=<page>&c=<course>`: `c` names the course kept on this phone, so a reload opens the right one.
- `useCourseSave.ts`: keeps each course (localStorage, per person, one record each, photo in its own record), saves, uploads the photo, sets the raffle, publishes, reads again after no reply.
- `CourseJourney.tsx`: the logic of `Make`, plus `CourseOpen` (a draft opened from anywhere, `EditorGate.tsx`) and `PhoneCourses` (My events).
- `coursePreview.tsx`: the real `BentoPage` with a made-up id and a query client that never sends a read.
- A flyer read as a course opens the journey with notes; an admin making one for another page keeps the weekly fallback.
- 16 tests in `course/__tests__/courseJourney.test.tsx` (moved there because `publicCache.test.tsx` scans every other file): four patterns to live, double tap, lost reply, raffle (off, on, free after on, refused, manager), reload on name, dates and price, another person, signed out mid-save.

## Tests changed, and why
- `flow.render`: Cancel on step 1 is a button now, not a link. `createStepsV2.matrix`: the header says "Step 1", because the number of steps depends on the answer.
- Named exceptions for the frozen drawing: `courseMake.ts` in `consistency.matrix`, `CourseDates.tsx` in `fpar.copy.matrix`.
- One addition to a copied file: `StartParts.tsx` passes `backTestId="org-back"`. The leave question of the create form listens for it; without it, Cancel dropped the question.

## Open
1. Tests still to write: offline at every step; raffle On then Off; the preview sends no read and counts no view (use the real `coursePreview`); a draft with no copy on this phone; storage off; two unfinished courses; the flyer start; the admin way in has no course; My events rows; photo kept, too big, and failed upload; reload on teacher and look.
2. Build the mockup (commit bafd42c89) and compare the listed cases at 390x844; nothing sideways at 320. No screen has been looked at in a browser yet.
3. `tests/e2e/walk-p3-create-kinds.spec.ts` has not been run.
4. One `/code-review` round has not been run (screens with saves need it).
5. PR body: not updated. `gh pr edit` is refused in cloud sessions and the task forbids `gh api`, so the text needs another way in. It needs both label blocks, the CI table, the preview URL and the tap table.
6. The phone's own Back leaves the journey (the course is kept and listed on step 1). The Back button on the screen goes one step back.

## Owner or dispatcher decisions
- **Contact on the page.** A course saved this way has empty `organiser_card_slot_1` and `_2`, and the save function refuses those keys. Its live page therefore has no "Ask the organiser" button, whatever the organiser page shows. The look and the Price note say what the live page will really show, which differs from the drawing. To match the drawing the server must fill those slots.
- **Raffle Off refused.** The result screen only has words for "could not be switched on". If the site refuses Off, nothing is said on screen.

## Checks here
| Check | Result |
|---|---|
| Typecheck | 0 errors |
| Unit tests | full run: 47901 passed, 19 failed. 17 also fail on main in this container (no network key: `integrityCouldNotRun`, four `*.contract` files). The other 2 (`publicEventRef`, `publicCache`) were ours, are fixed and pass; the full run was not repeated after that |
| Unused code, dancer-area isolation, mojibake, integrity, build | pass |
| `check:images` strict | red, also on main; 2 of the lines are in the frozen `CourseDone.tsx` and `CourseName.tsx` |
| `lint:architecture` | red on main too; no line of it is from the course files any more |
| Full lint chain, e2e walk | not run |

The pre-commit and pre-push hooks did not run: `.githooks/*` are not executable in this container, so git skipped them.

Verified on real data: read-only only (the quota function, the save function's refusals, the event view's organiser fields, the card slots). No save was sent.
