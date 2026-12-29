Brief-version: 2
Branch: claude/courses-make-draw
Design: https://claude.ai/artifact/NDNFFzTTcYhfRDVBCBS44D (owner said "build this" on 2026-12-29; frozen at commit bafd42c89)

# Courses, web job 2b: finish job 2 (tests, picture compare, walk, review fixes)

Size: 8 files, 700 lines

Job 2 stopped at its context limit. All its code is on `claude/courses-make-draw` (PR #3872, draft). Its hand-over is `docs/handover/2026-12-29-courses-web-2-partial.md` on that branch. Read it first, then `docs/briefs/courses-make-web-2.md` on `brief/courses-make-web`: its Tests, Six situations, mockup recipe, Rules and Out of scope sections apply here unchanged.

Your context is limited. Commit and push after each step below. Open only the files a step needs.

## Start

`git fetch origin && git checkout claude/courses-make-draw && git pull && git merge origin/main`

## What main lacks

- extends: the course journey of job 2, not yet tested or compared -- src/modules/organiser/p3/new/course/CourseJourney.tsx

## Steps, in order

1. Picture compare. Build the mockup from commit bafd42c89 (recipe in job 2's brief) and render the built course screens with made-up data at 390x844 for every job 2 case (start, name, dates, teacher, price, look, done, resume, and their filled, empty, error and missing states). Compare side by side. Fix every difference a person would see. Nothing spills sideways at 320 wide. Put the pairs of pictures where the PR reviewer can see them and name the path in your report.
2. Missing tests: offline at every step; raffle On then Off; the preview sends no read and counts no view (use the real `coursePreview`); a draft with no copy on this phone; storage off; two unfinished courses; the flyer start; the admin way in has no course; My events rows; photo kept, too big, and failed upload; reload on teacher and look.
3. Raffle Off refused: today nothing is said on screen. When the site refuses Off, say plainly that the raffle is still on and offer to try again, in the same style as the existing "could not be switched on" words. This small addition to the copied result screen is allowed.
4. Run `tests/e2e/walk-p3-create-kinds.spec.ts` and fix what your branch broke.
5. One `/code-review` round over the course files (they save data). Fix real findings.

## Six situations

Every fix here keeps job 2's answers true.

- Signed out: the screen says so with "Sign in", the course stays on the phone, sign-in returns to the same screen.
- No signal: Next works between screens; Publish and Save as draft say the course is safe on this phone.
- Reload or Back: every typed field, the screen and the series id come back.
- Second save: same course, same id, pattern and skip_dates sent again; two taps or a lost reply never make two.
- Account type: owner and manager can make one; helper sees start-helper; no page sees start-no-page; admin "for another page" has no course.
- Off or not loaded: venue and teacher lists say so with Try again; the preview works from the phone; there is no switch.

## Files

src/modules/organiser/p3/new/course/CourseJourney.tsx
src/modules/organiser/p3/new/course/useCourseSave.ts
src/modules/organiser/p3/new/course/coursePreview.tsx
src/modules/organiser/p3/new/course/CourseDone.tsx
src/modules/organiser/p3/new/course/__tests__/courseJourney.test.tsx
src/modules/organiser/p3/new/course/__tests__/courseJourneyMore.test.tsx
tests/e2e/walk-p3-create-kinds.spec.ts
docs/handover/2026-12-29-courses-web-2b.md

## Not yours

- The empty `organiser_card_slot_1` / `_2` on a saved course, so no "Ask the organiser" button: logged separately. Do not fix or work around it. It is not a picture difference to fix.
- The PR body and labels: the dispatcher writes them. Do not try `gh pr edit` or `gh api`. Instead write the text for "## Verified on real data", "## Phone QA", the CI table and the tap table (button | destination | prototype/OLD) into `docs/handover/2026-12-29-courses-web-2b.md` on the branch.
- The phone's own Back leaving the journey.
- Any file under `prototype/`: frozen.

## Checks before the last push

Lint, the typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`. Report a failure that main also has. The git hooks are not executable in a cloud container, so run these yourself.

## Stop

Stop after the push and report: what is done, what is not, test results, anything you were unsure of. The last commit message ends with `[worker-done <ticket>]`.
