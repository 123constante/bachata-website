# Courses, web job 2b: hand-over and PR text

Branch `claude/courses-make-draw`, PR #3872. Brief: `docs/briefs/courses-make-web-2b.md` on `brief/courses-make-web`. All five steps are done.
Pictures, mockup beside built: `docs/design/courses-make/pairs-2b/*.webp` (one sheet per screen group, plus the new raffle Off message at 390 and 320).

## What was wrong and is fixed
Found by the picture comparison:
- The look said "CITY" instead of the city, showed no venue address when the venue list came in late, and "Who's going" loaded for ever.
- A flyer read as a course opened the course screen and at once fell back to step 1.
- A refused photo now uses the drawing's words.

Raffle Off refused: "Course saved. The raffle could not be switched off, so it is still on." with Try again, on a live course and on a draft. After a refusal or a lost reply the site is read, so it is only said when the raffle was seen on.

Found by the one review round:
- Going Back during a save, or a photo upload, could lose or overwrite what was typed. Back now waits for the save.
- A photo that did not go up no longer counts as saved.
- A price or link typed wrong was left out without a word on Finish later or Publish from another screen. It now goes to that field.
- A course put live elsewhere now says the last changes were not saved, instead of only "already live".
- With storage off the app said "Saved on this phone". It now says to keep the page open.
- An unknown venue city moved the course to the organiser's city; a photo this phone lost removed the one on the site. Both are now left out of the save.
- With fewer classes, "last class they can join at" could show one class and save another rule.
- The orange bar on the look could still be tapped.
- A draft with more than one class, level or role opens in the editor, because these screens would drop the rest.

## Files outside the brief's list
- `scripts/onboarding-write-doors.json`: lists `organiser_save_course_v1`. The guard was red because of this PR. The live gate already names the function (read on production 2026-12-29).
- `views/courses.css` (the orange bar) and `views/CourseName.tsx` (one `loading` attribute). `CourseDone.tsx` has the raffle and "not saved" lines.

## Left open
1. **Two devices.** If a phone holds unsaved changes and the draft was changed on another device, the phone's copy wins without a warning. Fixing it needs a version kept with the phone's copy, and a choice on screen that is not drawn.
2. With a keyboard, the orange bar on the look can still get focus. It is drawn outside the look, by `BentoPage`.
3. The preview opens one live-updates channel, for its made-up id. It names nothing about the draft. Stopping it needs a change in `BentoPage`.
4. As in the brief, not ours: no contact button on a new course's page, and the phone's own Back leaves the journey.

## Picture differences that stay
102 cases were compared. 68 are the same to the pixel. The others:

| Cases | Why |
|---|---|
| look-* | The page's moving background, and the contact button (logged separately) |
| price-empty, price-free, price-no-link | The line about the contact, for the same reason |
| dates-error-*, dates-no-times, dates-picked-passed, dates-picked-started, name-missing, price-error, price-too-high, price-zero | The built screen was reached by a tap, so the wrong field has the cursor and is scrolled to |
| dates-ends-far, dates-picked-none | 4 pixels or fewer |
| name-flyer | Photo made again as a JPEG |
| dates-flyer | Says "Saved as a draft" because it was |
| done-ahead | The app's own no-signal line is above it |
| resume-drafts | The mockup has a cut-down My events; the app shows its real one |
| name-saving, name-signed-out | Cannot happen: with no dates there is nothing to send yet |
| start-saving, start-signed-out | Step 1 opens the course at once and sends nothing. Signing out there was not walked |

# PR text

## Verified on real data
- Shapes surveyed: read-only counts of production courses: 2 live, 16 ended, 3 archived, 0 drafts. The live onboarding gate names `organiser_save_course_v1`, and that function calls the gate.
- Checks run: 130 tests in `p3/new/course`, on answers in the shape of the live functions. The 5 tests for the bugs the comparison found and for raffle Off were run against the old code and failed there.
- NOT verified: no save, publish or raffle switch was sent to the real site, because that needs a sign-in. No real course draft was opened, because there are none.

## Phone QA
- Sizes checked: 390x844 beside the mockup, and 320x640 with nothing spilling sideways, 102 cases with made-up data
- Walked: step 1, name, dates, teacher, price, look and result, with their empty, filled, error, no-signal and signed-out states; a flyer to its course; Publish; raffle Off refused and Try again. Pictures: `docs/design/courses-make/pairs-2b/`
- Not verified: a real phone, a real sign-in, the preview deployment

**Checks**

| Check | Result |
|---|---|
| Typecheck | tsc run on cdc3ac8: 0 errors in branch files (0 in all) |
| Unit tests | 47934 passed, 18 failed. The same 18 fail on main in this container (four `*.contract` files with no network key, and `integrityCouldNotRun`) |
| `walk-p3-create-kinds` | 7 passed. One number changed from 6 to 7: step 1 has a fourth answer, "A course" |
| Lint chain | 7 links red, all red on main with the same findings; `check:onboarding-write-doors` was red from this PR and passes now |
| Unused code, dancer-area isolation, mojibake, integrity, build | pass |
| `check:images` strict | red on main too; no line is from this PR any more |

**Taps**

| Button | Destination | prototype/OLD |
|---|---|---|
| A course, Next | the course's name screen | prototype |
| Start from a flyer | the flyer screen, then the course's name screen | prototype |
| Next | the next course screen | prototype |
| Back | one screen back; from name, step 1 | prototype |
| Finish later, Save as draft | the result screen | prototype |
| See the page (price) | the look | prototype |
| Publish | the result screen, live | prototype |
| Try again (raffle Off) | asks again, stays on the result screen | prototype |
| Share it | the phone's share sheet | prototype |
| See the page (result) | the public event page (a draft: the look) | prototype |
| Finish it, Carry on | the first screen not finished | prototype |
| My events | My events | prototype |
| Throw it away | asks, then removes the course from this phone | prototype |

Preview: not checked. This session has no way to read its address; it is on the PR.
