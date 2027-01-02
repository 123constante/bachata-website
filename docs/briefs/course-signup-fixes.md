# WEBSITE: course sign-up fixes (both course forms)

Branch: claude/course-signup-fixes
Size: 14 files, 500 lines
Brief-version: 2
Model: opus

Owner said "Build this" 2027-01-02. Build to the end; stop only if a screen cannot match or a stored-data choice appears. No migration, no database change, no feature switch.

## Read first
Never run `gh api`. Fetch the drawing branch: `git fetch origin claude/course-fix-draw` (head 0ceba4725c8ab36042767870994607bab168686d).
- `prototype/course-everyone/screens.tsx` is the real public screen file with the fixes drawn: MOVE it into `src/modules/organiser/course/screens.tsx`. Do not rewrite it; small additions only.
- `prototype/courses-make/screens/make/{courseMake.ts,views/CourseName.tsx,views/CoursePrice.tsx}` hold the drawn dashboard changes: move those changes into the app files.
- `prototype/course-everyone/spec/fix/*.md` (+ .png) hold exact text, boxes and CSS per case. Build from these, never from this prose. The orange case picker in the dash PNGs is drawing chrome, not part of the screen.

## What main lacks
- extends: public form says "Next" and "Not live yet" until a tap really publishes -- grep: Not live yet
- extends: nothing is picked for "book first" in either form, and a blank choice saves and reopens blank -- grep: signup_rule
- extends: neither form can go live (or show the page for publishing) without the book-first choice -- grep: bookFirst
- one shared price reader, run on leaving the box, used by all four price screens -- grep: readCoursePrice
- extends: name boxes state their limit (80 public, 120 dashboard); a cut flyer name is said -- grep: maxLength
- extends: One day only / Repeats / Dates I pick from /add-course goes straight on with no welcome page -- grep: add-course

## Files
- `src/modules/organiser/course/screens.tsx`
- `src/modules/organiser/course/CoursePage.tsx`
- `src/modules/organiser/course/answers.ts`
- `src/modules/organiser/course/step.ts`
- `src/modules/organiser/course/publishModel.ts`
- `src/modules/organiser/course/reads.ts`
- `src/modules/organiser/course/usePublish.ts`
- `src/modules/organiser/doors/DoorPage.tsx`
- `src/modules/organiser/p3/new/course/courseMake.ts`
- `src/modules/organiser/p3/new/course/courseSave.ts`
- `src/modules/organiser/p3/new/course/views/CourseName.tsx`
- `src/modules/organiser/p3/new/course/views/CoursePrice.tsx`
- `src/modules/organiser/p3/new/course/nextrun/NextPrice.tsx`
- `src/modules/organiser/p3/v2/CoursePricePage.tsx`
Plus the existing tests for these files and one new test file for the price reader and the blank rule.

## Facts that bite (verified on origin/main)
- Public save writes `drop_in` for a blank rule (publishModel.ts ~119,125); dashboard reopen reads blank as book first (courseSave.ts ~198). Both must keep blank.
- A live course with no rule and no link shows "Book with the organiser first" (courseBooking.ts ~90), so publish must require the choice.
- Both forms preselect book first: course/answers.ts ~26 and p3/new/course/courseMake.ts ~38. Kept drafts and live courses keep the choice they have. No data writes.
- After the email code the live app publishes by itself (CoursePage.tsx ~326). Code screen says "Next" and that tap must not publish (journey: signed out, email already has one page: Next, email, code, back to Check, button now says "Publish").
- Check shows "Next" while pages are not read yet, and that tap can publish today (CoursePage.tsx ~475,488; usePublish.ts ~184). It must not.
- Price: "£60", "60 £", "12,50" read as 60, 60, 12.50. Range 0 to 999, 2 decimals (`_course_price_problem_v1`); "1,000" stays typed and is refused with words. Each screen keeps its own minimum (edit price accepts 0 as free). Refused text stays in the box.
- Public price already reads "£60" and "1,000" (step.ts ~131); 12,50 is missing there.
- Flyer names are cut at 80 silently (course/reads.ts ~77). "The name was cut" shows only when the flyer name was longer than 80.
- Tapping a book-first choice closes the box.
- Signed out, straight-on lands on the email screen; Back returns to the kind list; a half-done set-up there is not reset (DoorPage.tsx ~32). Direct visitors to /add-events keep the welcome page. Signed in: where the door sends them today.
- With gaps or a passed date the button says "Next" and the line says what is left. "Publish my course" on the page-name and photo screens stays.
- Dashboard: a draft with no choice can be saved; "See the page" or publish needs the choice.
- If `course/screens.tsx` on main changed since the drawing, keep main's changes.
- If you touch `CourseCarryOn.tsx` also fix its computer-width bug (P1015); otherwise leave it.

## Done
1. A new organiser never sees "Publish" on a tap that does not put the course live, and reads "Not live yet" while steps remain.
2. Signed in with one page and no gaps: "Publish", one tap, live.
3. Neither book-first button is picked until tapped; a course cannot go live without the choice.
4. A kept draft or live course keeps its choice.
5. One day only, Repeats, Dates I pick never show the welcome page from /add-course, and Back returns to the kind list.
6. "£60" and "12,50" work in every price box of both forms; 1000 or more is refused on screen with words, never only at save.
7. Name boxes say the limit; no name is shortened unseen.
8. Typed input is never lost on any error, reload or Back.
9. Public screens match spec at 390x844, read well at 1280 (narrow centred column), nothing spills sideways at 320.
Tests: blank, saved, reopened, refused. Run new tests against the unfixed code first. Update tests that tap "Publish".

## Inventory first
Before code, write `INVENTORY.md` in the PR body scratch (not committed): every control and text on each changed screen and its coverage by a spec file or a kept behaviour.

## Prototype checklist
- [ ] public Check: gaps, all filled, one page, two pages, date over, pages not read
- [ ] book-first row, choice box, chosen row
- [ ] public price box empty and filled; name box limit; long flyer name said
- [ ] dashboard price with no choice (Before it can go live); dashboard name at 120
Tap table in the PR body: (button | destination | prototype/OLD). Any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: button says Next; email and code steps never publish; kind taps land on the email screen.
- No signal: publish and save keep the typed answers and show the existing error words.
- Reload or Back: draft keeps blank or chosen book-first and typed price; Back from email returns to the kind list.
- Second save: one save at a time as today; a second tap during publish sends nothing.
- Account type: one page says Publish; no page or 2+ pages says Next; doorway account unchanged.
- Off or not loaded: pages not read yet shows Next and that tap does not publish.

## Do not
Density-exempt calendar files, src/components/ui/dialog.tsx, migrations, workflows, any file not listed (tests excepted). Use HTML entities for punctuation in JSX. Use scripts/safe-edit.py as the repo requires.

## Finish
`npm run typecheck`, `npm run test:unit` for touched areas, `npm run lint`, and the CI steps that apply. One PR to main, body from the repo template with "Verified on real data" and "Not verified". Never merge.
