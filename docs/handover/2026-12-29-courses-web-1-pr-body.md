Courses, web job 1 of 4: the approved course screens are app files, and `courseSave.ts` turns a course into the save. Nothing is wired up, so nothing changes for users. Keep as a draft: job 2 continues on this branch.

**Red because of this PR (an owner decision is needed)**

The mockup files must stay byte for byte, and no test may be loosened, so these stay red:
- `consistency.matrix.test.tsx` "no short weekday or month names": `courseMake.ts` writes "Tue 19 Jan". Earlier frozen mockups got a named exception there.
- `fpar.copy.matrix.test.ts` '"Put back" as a button label': `CourseDates.tsx` has a "Put back" button.
- `check:images`: 2 more images with no `loading` (`CourseDone.tsx`, `CourseName.tsx`). Already red on main with 23.
- `lint:architecture`: 4 more lines naming `organiser_id` (`courseSave.ts` and its test), the key the server asks for. Already red on main. Its own way out is a line in `allowFiles`.

**For job 2**
- `coursePayload(course, organiserId, now, { seriesId, cityId })` has a 4th argument the brief did not have. The city is looked up (`resolveCreateCityId`), and the price ids are made from the series id, so they are the same on every save and phone.
- `courseRefusal(error, pattern)`: pass the pattern, because "Dates I pick" has no `cm-first` box; it then opens `cm-add`. `course_is_live` gives `already`. For `name_required` and `bad_late_join` the words are null (no WORDS line fits); `cm-upto` is only on screen when "up to class" is picked.
- `courseFromWorkspace(workspace, programme, phoneCopy)`: the workspace has only the venue's id, so the name is empty until job 2 looks it up. The raffle has its own read. Only one level fits the screen, so the first stored one is used.
- Each save sends one class called Class. Sessions added to the draft in another editor would be replaced.
- `scripts/knip-baseline.json` lists the new files as unused, because nothing imports them yet. Run `node scripts/check-knip.mjs --update` after wiring.

**Copies**: `git diff --no-index` between the mockup and the app prints nothing for 12 of the 13 files. In `StartParts.tsx` it prints the three allowed lines: `onFlyer?`, `data-testid="p3-ask-next"`, and `data-testid="p3-new-flyer"` with the button hidden when `onFlyer` is absent.

**Six situations**

| Situation | Result |
|---|---|
| Signed out | `courseRefusal` gives `signedout` |
| No signal | `courseRefusal` gives `noanswer` |
| Reload or Back | `courseFromWorkspace` gives the same dates and answers |
| Second save | the whole course every time, pattern and skip_dates included |
| Account type | no longer owner or manager gives `rights` |
| Off or not loaded | n/a, nothing is wired up |

**Checks per CI job**

| Job | Result here |
|---|---|
| Typecheck | 0 errors |
| Unit tests | 47714 passed, 19 failed: the 2 above, and 17 that fail the same way on main in this container |
| Lint chain | 7 links red, the same 7 on main; `lint:architecture` has 4 more lines |
| eslint on the new folder | clean |
| Unused code | passes with the new baseline lines |
| Dancer-area isolation, mojibake, integrity | pass |
| Images (strict) | red, also on main; 2 more here |
| Build | passes |

## Verified on real data
- Shapes surveyed: read-only counts of the 21 courses in production: live, ended and archived; 3 to 30 dates; cancelled dates; 0 to 3 prices; 0 to 3 levels; no venue; no sign-up rule. There are no course drafts, and no course has a late joining rule yet.
- Checks run: the live save function was read and the payload keys and refusal codes matched to it. Its date planner was asked for six courses (weekly and monthly with a skip, fortnightly over the clock change, last weekday of the month, 29 February); the tests hold those answers where they use the same course. 85 tests in `courseSave.test.ts`.
- NOT verified: no save was sent, because that needs a sign-in. No real draft was opened again, because there are none.

## Phone QA
- Sizes checked: 390x844
- Walked: the mockup's own walk with the app's copies in place of its files, made-up data, also at 320x640: 402 case runs, 0 failed, nothing spilling sideways
- Not verified: the screens inside the app (no route yet), a real phone, and a picture-by-picture comparison with the mockup.

**Taps**

| Button | Destination | prototype/OLD |
|---|---|---|
| All buttons on the new screens | none yet: job 2 wires them | prototype |
| Today's create flow | unchanged | OLD until job 2 |
