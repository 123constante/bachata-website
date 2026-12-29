Brief-version: 2
Branch: claude/courses-make-draw
Design: https://claude.ai/artifact/NDNFFzTTcYhfRDVBCBS44D (owner said "build this" on 2026-12-29; frozen at commit bafd42c89)

# Courses, web job 2 of 4: an organiser makes, saves, publishes and carries on with a course

Size: 15 files, 1500 lines

Continuation of courses-make-web-1. Start only when job 1 has reported AND job 3 is merged: the look screen shows the real event page, so it needs job 3's course words and its `preview` setting. Same branch and same PR as job 1. Job 4 touches other files and can run at the same time.

## From job 1 (read before you start)

- Read "For job 2" in `docs/handover/2026-12-29-courses-web-1-pr-body.md` on your branch. Those five points are part of this brief.
- Two tests are red because the frozen files may not change: "no short weekday or month names" (`consistency.matrix.test.tsx`, "Tue 19 Jan" in `courseMake.ts`) and `"Put back" as a button label` (`fpar.copy.matrix.test.ts`, `CourseDates.tsx`). Add a named exception for exactly these two files, the way earlier frozen mockups did. These two test files are allowed on top of the file list.
- Run `node scripts/check-knip.mjs --update` after wiring (`scripts/knip-baseline.json`, also allowed). For `lint:architecture`, add the one `allowFiles` line for `courseSave.ts` and its test.
- Main now has website#3870 (festival screens), which changed `WhatAndWhen.tsx` and `EditorGate.tsx`. Keep its behaviour.

## Goal

From New event an organiser picks "A course", fills four short screens, looks at the page, and publishes or saves a draft. Nothing typed is ever lost, and one course is never made twice.

## Start

`git fetch origin && git checkout claude/courses-make-draw && git pull && git merge origin/main`. Read `docs/briefs/courses-make-web-1.md` on branch `brief/courses-make-web`: its server contract is this job's contract too.

## What main lacks

- The course journey: step 1, four screens, the look, the result -- grep: CourseJourney
- One place that keeps, saves and publishes a course -- grep: useCourseSave
- The look at a page that is not public yet -- grep: coursePreviewSnapshot
- extends: step 1 of New event offers a course -- src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
- extends: a course draft opens the journey again -- src/modules/organiser/p3/v2/EditorGate.tsx

## Files

- `src/modules/organiser/p3/new/course/*` (new): CourseJourney.tsx, useCourseSave.ts, coursePreview.tsx, courseJourney.test.tsx
- `src/modules/organiser/p3/new/CreateFlow.tsx`
- `src/modules/organiser/p3/new/CreateStepsV2.parts.tsx`
- `src/modules/organiser/p3/new/useFlyerRead.ts`
- `src/modules/organiser/p3/new/flyerToDraft.ts`
- `src/modules/organiser/p3/shell/paths.ts`
- `src/modules/organiser/p3/v2/EditorGate.tsx`
- `src/modules/organiser/p3/r4/R4EventsMatch.tsx`
- `src/modules/organiser/p3/new/__tests__/*` : flow.render.test.tsx, createStepsV2.matrix.test.tsx, flyerToDraft.matrix.test.ts, flyerReadFixtures.ts

Do not edit the 13 files job 1 copied. A small addition to one is allowed only if a screen cannot work without it; name it in the PR. If you need a 16th file, stop and report.

## What to build

1. **Step 1.** `HowOftenStep` shows `StartTile` in place of `WhatAndWhen` for a new event. Going back to step 1 of an event already on the site keeps `WhatAndWhen`, without a course. The three choices of today go on exactly as today, same answers, same addresses. "A course" goes to the journey. The admin "for another page" way in keeps today's step 1, without a course.
2. **The way in.** One new address on the create page (`at=course`, plus `o` for the page) opens the journey, after the same gates as every event: no page, page not set up, which page, may this person add events. Do not make `course` a buildable kind in `model.ts`; the old form cannot build one. Leave that file alone.
3. **The journey.** `CourseJourney.tsx` carries over the logic of `Make` in `prototype/courses-make/screens/make/index.tsx`: order name, dates, teacher, price, look, done; which field a Next stops at; what Finish later does; every refusal block and its button; the "Not finished yet" rows; the flyer notes. Read that file line by line. Leave out only its made-up answers.
4. **Keeping it.** Every change is kept on the phone at once, per signed-in person and per page, so a reload, Back, a crash or signing in again brings it back. It is never shown to another person on the same phone. Several unfinished courses can be kept. A picture that cannot be kept across a reload is said on the screen, never dropped in silence. Storage off: the journey still works.
5. **Saving.** `useCourseSave.ts` calls `organiser_save_course_v1` with `coursePayload`, so pattern and skip_dates go every time. Same content = same key, changed content = new key, one save at a time. A key is only ever reused to resend the very last attempt (the server answers a used key from memory and writes nothing, so going back to earlier content needs a new key). As in `Make`, Next on name, dates, teacher and price saves the draft to the site once `canBeDraft` is true and there is signal. The series id is made once per course and kept. Follow `useCreateSave.ts`: the picture is uploaded with `uploadEventPicture` once the course exists, then saved with it; a failed picture says so and never loses the course.
6. **Publishing.** Save, then raffle, then `profileQuestionsLeft`, then `series.set_lifecycle` to live with the version just read. No reply: read the course again; if it is live, show the live result; if that read fails too, show the `lost` state, and a later success says "It was already live. You have one course, not two." The Vercel cache needs no work here: the server does it.
7. **Raffle.** The switch shows only on a course with a price (the price screen already hides it when free). Send `setRaffleSeries(id, true)` AND `setRaffleSeries(id, false)`: whenever the answer differs from the value last read from the site, and always Off when a course became free. Read the saved value when a draft opens. A refused switch never stops the publish: it shows the raffleFailed line. Owner means the chosen page's `role === 'owner'` (`HomeOrganiser.role`): only an owner gets the switch and only an owner's save calls `setRaffleSeries`; the server refuses a manager. The saved value is `series_raffle_enabled` from `organiser_raffle_nights_v1`, read after the first save too, never assumed off. A manager sees the screen as drawn in price-raffle-manager.
8. **Look at the page.** The site gives NO page for a draft: `event_view_p5` answers empty unless the event is live, paused or ended. So `coursePreviewSnapshot` builds the page's answer from the course on the phone, in the shape of `pageAnswer`, `programmeAnswer` and `raffleAnswer` in `prototype/courses-make/screens/make/data.ts`, through the app's own `parseEventPageSnapshot`, `parseProgramItems` and `parseRaffleEventBox`. Show it in the real `BentoPage` inside its own query client, already filled under the same query keys. Pass `preview` to BentoPage (from job 3), so no view is counted. Use a made-up id, so nothing is asked about the draft. The page's organiser name, picture and contact come from the real page. Load BentoPage only when this screen opens.
9. **Carrying on.** Opening a course draft (`format` course, `lifecycle_status` draft) from anywhere opens the journey at its first unfinished screen, in `EditorGate.tsx`. Any other course opens the editor as today. PR #3870 adds a festival branch to the same file: merge main first and keep both. My events shows "Not finished yet" rows for courses that are only on this phone, above the drafts, as in resume-drafts.
10. **From a flyer.** A flyer read as a course starts the journey with what was read and the notes above each screen, in place of "Courses cannot be made here yet". Festivals keep today's fallback. A venue not on the list is said, not guessed.

## Cases to match

Step 1: start-1-tile, start-1-tile-picked, start-saving, start-error, start-no-page, start-no-signal, start-setup, start-daily, start-helper, start-signed-out, start-pick-page, start-page-picked, start-flyer, start-flyer-little.
Screens: every case starting name-, dates-, teacher-, price-, look- and done- in `cases.json`. Carrying on: resume-new, resume-drafts, resume-raffle.
Compare the filled, empty, error and missing ones side by side; walk the rest once.

## Tests

- Each of the four patterns from step 1 to live, with the payload checked: pattern and skip_dates in EVERY call, the second save included.
- Raffle On, On then Off, Off untouched, course made free after On, raffle refused.
- Two fast taps on Publish make one course. A lost reply, then Try again, makes one course.
- Offline at every step; signed out in the middle of a save; another person on the same phone sees nothing.
- Reload on each screen gives back each typed field. Back keeps it too.
- A draft with no copy on this phone opens with the right dates.
- The preview asks the site nothing about the draft and counts no view.
- The three old choices on step 1 still open the same addresses. The admin way in has no course.
- The other tests in that folder stay green without edits: they tap step 1 by its words and by `p3-ask-next`.
- The four listed test files that said "courses cannot be made" now say what is true.

## Six situations

- Signed out: the screen says so with "Sign in", the course stays on the phone, and signing in comes back to the same screen (the -signed-out cases).
- No signal: Next still works between screens; Publish and Save as draft say it is safe on this phone (the -no-signal cases, dates-draft-no-signal).
- Reload or Back: every typed field, the screen and the series id come back. Cancel on step 1 keeps the course.
- Second save: same course, same id, pattern and skip_dates sent again; two taps or a lost reply never make two.
- Account type: owner and manager can make one; a helper sees start-helper; no page sees start-no-page; a manager sees the raffle switch as drawn; admin "for another page" has no course yet.
- Off or not loaded: venue and teacher lists that do not load say so with Try again and do not block Finish later; the preview works from the phone; there is no switch.

## The mockup and how to see it

The mockup is a prototype folder, `prototype/courses-make/`, on branch `claude/courses-make-draw`. It is FROZEN at commit `bafd42c89`. Nobody edits it.
It draws the app's own parts with made-up data. Make your own pictures from that exact commit, in a folder of its own:

```
git fetch origin claude/courses-make-draw
git worktree add ../courses-mockup bafd42c89
cd ../courses-mockup && npm ci && npx playwright install chromium
node prototype/courses-make/build.mjs ../courses-mockup-out
node prototype/courses-make/walk.mjs ../courses-mockup-out
```

The walk writes one picture per case at 390x844 and 320x640 in `../courses-mockup-out/shots/`. The last line is "WALK DONE cases=.. failed=..".
Open one case by hand: `../courses-mockup-out/page.html#<case id>`. All case ids: `prototype/courses-make/screens/make/cases.json`.
Exact styles, sizes and words of the main cases: `docs/briefs/courses-make-spec/<case id>.json` on branch `brief/courses-make-web` (`git fetch origin brief/courses-make-web`, then `git show FETCH_HEAD:docs/briefs/courses-make-spec/<case id>.json`). These exist for: start-1-tile-picked, name-filled, dates-filled, teacher-filled, price-filled, look-ready, done-live, resume-drafts, page-filled, page-raffle, page-finished, page-cancelled. For any other case, read the computed styles from your own build.
If a screen cannot match its picture, stop and report it. Do not choose another look.

## Prototype checklist

- [ ] Step 1: four choices, flyer button, Cancel, "For {page}" with Change, "Not finished yet" rows with "Throw it away".
- [ ] Name: name, venue, picture, words, notes from the flyer.
- [ ] Dates: how often, first class, how many, times, skip a date, add a date.
- [ ] Teacher and level.
- [ ] Price: price, one class, how to pay, joining late, sign up or turn up, raffle.
- [ ] Look: the page cannot be tapped, Publish, Save as draft, Back.
- [ ] Done: live, draft, phone, already live, raffle refused; Share it, See the page, Finish it, Carry on, My events.
- [ ] My events: phone-only rows and drafts.

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions in code, commits or the PR.
- No feature switch. Undo = revert the PR. Do not add, read or remove a flag for this work.
- Reuse what the app has. No new dependency. No edits to generated types. In JSX use HTML entities, not raw Unicode punctuation.
- Never test on a real organiser. Never merge, approve or apply anything. Never run `gh api`.
- Before the LAST push run: lint, the typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`, and the create walk `tests/e2e/walk-p3-create-kinds.spec.ts`. Fix what your change broke; report a failure that main has too.
- PR body: "## Verified on real data" (say honestly what you could not check without a sign-in), "## Phone QA" (pictures at 390x844 beside the mockup, and nothing spilling sideways at 320 wide), the per-job CI table.
- End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Out of scope

Card tickets for a course. Cancelling one class, the next run, and changing a live course beyond today's editor. Lists, map and calendar. A course made by an admin for another page. Any database change. Files of jobs 3 and 4.

## Stop

Stop after the push and report: what is done, what is not, the test results, and anything you were unsure of. The last commit message ends with `[worker-done <ticket>]`.
