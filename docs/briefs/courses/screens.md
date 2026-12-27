# Brief: Courses job 1, website screens (move the drawing into the app on real data)

Brief-version: 2
Branch: claude/courses-screens
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 15 files, 1500 lines of hand-written change (tests, generated types and the moved drawing files not counted)
Design: prototype/courses on branch draw/courses-a (commit 82aa8e507)

## Goal
The owner approved the drawing on branch `draw/courses-a`. Make the live site look exactly like it, fed by real data. A course is classes inside one event over 4 or more sessions. The server already returns course facts (admin PR 3772, live).

Start: merge `origin/draw/courses-a` into your branch. The files in `prototype/courses/views/` move into their real paths; then delete `prototype/courses/`. Move them, do not rewrite them (small additions only). CARE: the drawing is older than main. `views/Classes.tsx` lacks newer lines of `src/pages/Classes.tsx` (the calendar's `citySlug`, the beat counter link). Apply only the drawn additions; keep every newer line of main. Do the same check for the other two views.

## What main lacks
- changes: the course page card does not show level, class title, teacher or extra classes -- grep: extraDates.has
- changes: the classes page has no "Courses starting soon" block -- grep: SoonCourse

## Server contract
Live now:
- `event_view_p5` snapshot, courses only: `course: { finished, runs:[{run_no,class_count,first_date,last_date,label}], classes:[{occurrence_id,date,run_no,class_no,class_count,is_cancelled,is_extra}] }`.
- `get_calendar_events_v2` course rows: `meta_data.course = {run_no,class_no,class_count,is_extra,finished}`.
- `search_public_v8` events: `is_ended` true for a finished course.
- `get_public_events_list_v2`: column `is_cancelled`; cancelled names start "Cancelled: ".
- `record_signup_source_v1(..., p_course_id uuid)`: the course's series id or public event id.
- `course_cancel_preview_v1(p_occurrence_id)`: read its body in bachata-admin migration 20270328100340 or the generated types.
Added by a parallel admin job; build against this, and keep the site correct while it is absent:
- `search_public_v8` events of courses gain `course: {state:'coming'|'running'|'finished', n?, of?, date?}`.
- new `public_courses_starting_soon_v1(p_city_slug text, p_limit int)` returns `[{id,name,start,classes,where}]`, `id` = public event id.

## Prototype checklist
- [ ] Course card: headline "Starts Tue 2 Mar" / "Class 3 of 8 is Tue 2 Mar" / "This course has finished"
- [ ] Course card: day and hours line, level as a label ("Beginner"; app value `beginner`); no class count on the card
- [ ] Course card: one row per session: title and teacher (photo else initials, tap opens the teacher's page; two teachers "with A and B"; no teacher: title only; default title "Class" or "Class 2": only "with A"; no programme: no row; finished: last class's row)
- [ ] Course card: rows; cancelled row struck; "Extra class" beside the added date; long list folds as today
- [ ] Course card: "This course has started. Ask the organiser if you can still join."
- [ ] Course card: no booking link: "Book with the organiser first." (also when sign_up_first is not set)
- [ ] Separate Schedule box is hidden on courses (inside ScheduleBlock); non-courses unchanged
- [ ] Only action button = the bottom bar; keep TICKETS; no new button
- [ ] Classes page: "Courses starting soon", 3 at most, hidden when empty
- [ ] Search result line: "Course starts Tue 2 Mar · London" / "Course, class 3 of 8 · London" / "Course finished · London"

## Also required (no drawing; standard look)
- A finished course sends no event offers to Google and no EventScheduled for a past class.
- .ics: a cancelled class has `STATUS:CANCELLED`. The embed and feed keep working; `type=course` passes through.
- Elsewhere than the card say "8 classes", never "8-week" unless every gap is 7 days. Counts are per run (`run_no`), cancelled not counted. `courseLadderModel` must be right for a picked (non-weekly) date list.
- Classes on different weekdays or times: no single day-and-time line; each row shows its own.
- A signup started from a course page records the course id.
- Organiser cancel sheet (`p3/v2/CancelNight.tsx`, smallest addition): on a course, "An extra class will be added on Tue 2 Mar." from the preview. If the preview fails, say you could not check and do not block or clear the typed reason.
- Organiser course words: a course on a picked list that is weekly still reads "Every Sunday"; "Class n of N" counts per run (`p3/model/repeat.ts` courseLine; `organiser/events/schedule.ts` only if its words change).
- Back returns to the list the dancer came from.

## Files
- `src/pages/Classes.tsx` and its route loader
- `src/modules/event-page/bento/BentoPage.tsx`, `blocks/WeeksLadderBlock.tsx`, `blocks/ScheduleBlock.tsx`, `blocks/courseLadderModel.ts`
- `src/lib/searchEventSubtitle.ts`, `src/hooks/useSearchResults.ts`, `src/lib/signupSource.ts`
- `app/routes/event.tsx`, `app/routes/api.ics.calendar.tsx`, `app/lib/publicEventsList.ts`
- `src/modules/organiser/p3/v2/CancelNight.tsx`, `p3/model/repeat.ts`, `src/modules/organiser/events/schedule.ts`
- tests for the above, generated Supabase types, `prototype/courses/` (delete)

## Do NOT touch
`src/pages/SearchResults.tsx`, `src/modules/tickets/`, `src/components/ui/dialog.tsx`, the density-exempt calendar files, `supabase/**`, workflows, `scripts/**`, `.env*`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: every public screen works signed out; nothing private shown
- No signal: today's standard error states; typed cancel reason is kept
- Reload or Back: course page and search reload to the same view; Back returns to the list
- Second save: cancel tapped twice sends one command; the server adds one extra class
- Account type: cancel warning only for people who can already cancel
- Off or not loaded: no switch; missing course facts or the absent new fields leave today's screen, never a crash

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and a TAP TABLE (button | destination | prototype/OLD) with no OLD row for drawn elements; screenshots at 390x844 of each drawn case; nothing spills sideways at 320 wide; lint, types, tests and build green; last commit subject ends with the [worker-done ...] marker. Never merge or approve.
