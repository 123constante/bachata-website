# Courses job 1: website screens (handover)

State: code complete and pushed on `claude/courses-screens`. PR NOT opened: `gh pr create` is refused here (GraphQL) and the task forbids `gh api`.
Next: open the PR into `main` with the body below (both PR body checks exit 0), add the preview URL, wait for CI.

tsc run on 1cee2d7ca154ecf3618090066a8e083bd5e47fe9: 0 errors in branch files.
Blocked: title "feat(courses): course card, starting-soon courses and course search words".

---

Courses job 1: the approved drawing (`draw/courses-a`, 82aa8e507) on real data. Brief: `docs/briefs/courses/screens.md` on `brief/courses-screens`.

## What changed
- Course card: drawn headline, day and hours, level, next class's title and teacher, extra-class tag, still-join line. Feeds from `event_view_p5` `course`. No separate Schedule box when the card shows.
- Bottom bar on a course with no booking link: "Book with the organiser first." (not on drop-in).
- Classes page "Courses starting soon" (3 at most, hidden when empty or the function is absent).
- Search line for courses; `.ics` `STATUS:CANCELLED`; no Google event node for a finished course or past class; signup records the course id.
- Organiser: cancel sheet names the extra class; "Class n of N" per run; a weekly picked list reads "Every Sunday".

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
- Shapes surveyed: read-only, all non-archived courses in prod: live and ended; rule null / drop_in / sign_up_first; finished and not; one cancelled class; with and without booking link; 3 to 16 classes; one run, one weekday, no extra classes, level null on all.
- Checks run: tsc (0 errors), vitest for event-page, pages, organiser and the new tests (pass), knip, dancer-area isolation, mojibake, integrity, build. The full `test:unit` failures left are network contract tests (no API key here). `check:bundle-budget`, `check:lazy-route-css`, `check:images` and `lint:architecture` fail locally the same way on `main`.
- NOT verified: `public_courses_starting_soon_v1` and search `course` (not live yet; mocked); extra classes and several runs (none in prod); a real cancel; a real signup; `check:first-load-requests` and `check:doc-weight` (cannot run here); the preview deploy (Vercel API blocked from this session).

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill
- Walked: not started, class 3 of 8, cancelled with extra class, no booking link, finished, 16 classes, search, classes page (real screens, made-up data)
- Not verified: a real phone; the organiser cancel sheet in a browser

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiExY6Y8jUjSWD6njgS
