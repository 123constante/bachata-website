# Courses job 1: website screens (handover)

State: review fix round 1 (brief `docs/briefs/courses/screens-fix1.md`) done and pushed on `claude/courses-screens`, PR #3762.
Next: paste the body below into PR #3762 (the cloud session could not edit it: `gh pr` is refused and the task forbids `gh api`), read CI, review.

tsc run on 45d0bf6: 0 errors in branch files.
Over the brief's size cap: 9 source files from the brief's goal plus 3 small lint fixes (`types.ts`, `onboarding-write-doors.json`, `WeeksLadderBlock.tsx`).
Test changed on purpose: the owner cancel-key mirror now lists `extra`, which the live server allows.

---

Courses job 1: the approved drawing (`draw/courses-a`, 82aa8e507) on real data. Brief: `docs/briefs/courses/screens.md` on `brief/courses-screens`.

## What changed
- Course card: drawn headline, day and hours, level, next class's title and teacher, extra-class tag, still-join line. Feeds from `event_view_p5` `course`. No separate Schedule box when the card shows.
- Bottom bar on a course with no booking link: "Book with the organiser first." (not on drop-in).
- Classes page "Courses starting soon" (3 at most, hidden when empty or the function is absent).
- Search line for courses; `.ics` `STATUS:CANCELLED`; no Google event node for a finished course or past class; signup records the course id.
- Organiser: cancel sheet names the extra class; "Class n of N" per run; a weekly picked list reads "Every Sunday".
- Review fix round 1: cancelling a whole course sends `extra: false` on every class (and on its Undo), so no replacement classes are added. The cancel sheet says "Checking the extra class..." and holds Cancel; no signal or a failed check says so and does not hold it. Bringing a class back shows the server's extra-class message. A failed server read of starting-soon courses is asked again by the browser.
- Lint: the three findings the branch had added are cleared (`course_cancel_preview_v1` listed as a read, typed starting-soon call, wall-clock reader in the course card).

## Tap table
| button | destination | prototype/OLD |
|---|---|---|
| TICKETS (bottom bar) | ticket link / sheet, as today | prototype |
| Class row | same page, `?occurrenceId=` (replaces history) | prototype |
| Past classes (n) | opens the fold | prototype |
| Teacher photo / name | the person's page from the shared mapping; plain text when they have none | prototype |
| Starting-soon card | `/event/<id>` | prototype |
| Search result | course page, as today | prototype |

## Differences from the brief
- The drawing branch was not git-merged: the three views were copied from it, so there is no `prototype/` to delete.
- Schedule box is hidden from `BentoPage` (hidden blocks), not inside `ScheduleBlock`, so no empty grid cell is left.
- Cancel sheet says "Tuesday 2 March", not "Tue 2 Mar": an existing organiser test bans short date words.
- Teacher-only people are plain text while teacher pages are closed (the site's one link mapping).
- Files beyond the list: `CourseCard.tsx`, `coursesStartingSoon.ts`, `NightCancelled.tsx` (one prop).
- Old tests asserting "n-week course" / "Week n" / "Course finished" now assert the drawn words; the drawing replaces that copy.
- Supabase types for `is_cancelled` and `course_cancel_preview_v1` added by hand.
- A signup from a course subdomain address (no `/event/` in the path) records no course id.

## Verified on real data
- Shapes surveyed: read-only, all non-archived courses in prod: live and ended; rule null / drop_in / sign_up_first; finished and not; one cancelled class; with and without booking link; 3 to 16 classes; one run, one weekday, no extra classes, level null on all. Round 1: bodies of the cancel, extra-class and preview functions read live; `public_courses_starting_soon_v1` now exists and returns 0 rows for London.
- Checks run: tsc 0 errors; unit tests in two shards, only failures are network contract tests (no API key here) and `integrityCouldNotRun` (sandbox resolves typescript globally); knip, dancer-area isolation, mojibake, integrity pass; `npm run lint` has the same 8 red links and findings as `main`, none added by this branch. New tests fail on the old code.
- NOT verified: a real course cancel or bring back; search `course`; extra classes and several runs (none in prod); a real signup; `check:first-load-requests`, `check:doc-weight`, build and bundle checks were not rerun this round; CI job results and the preview deploy (not readable from this session).

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill
- Walked: not started, class 3 of 8, cancelled with extra class, no booking link, finished, 16 classes, search, classes page; round 1: organiser cancel sheet (checking, extra date shown) and put back with the server message, at 390 and 320 (real screens, made-up data)
- Not verified: a real phone

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiExY6Y8jUjSWD6njgS
