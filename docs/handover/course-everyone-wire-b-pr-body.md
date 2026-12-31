Publish on `/add-course` now makes the page, the venue and the course, and lands on Live, where the person can share it, add the level and "I teach it", and open Edit or My events. The phone header gets a fifth button, "Add event". All behind `courseEveryone` (`VITE_ENABLE_COURSE_EVERYONE`, off): with it off the header, the home page and the routes are as today.

Brief: `brief/course-everyone-wire-b:docs/briefs/course-everyone-wire-b.md`. Handover: `docs/handover/course-everyone-wire-b.md`.

## What to know
- Order: keep the draft on the account, look up a typed venue, upload the photo, keep it again with the photo, publish. What is done is remembered on the phone, so a retry or a reload does only the rest, with the same key.
- When a course is live, the draft on the phone becomes a new empty one with a new key. Back or a reload cannot publish it twice.
- If an answer was lost and the course had gone live with earlier answers, Live shows those answers and says so.
- Three things can only be saved after the course is live: the new page's photo, a single class with its own time, and the raffle. Until they are saved the public page lacks them. If one fails, Live says which and offers "Try again".
- `organiser/shared/towns.ts`: `searchTowns` is now exported. Nothing else outside the module changed except the header button and "Carry on with your course" on the home page.

## Where the screens differ from the drawing
- Who teaches: only "I teach it" can be set, because `course_everyone_details_v1` takes nothing else. The search box is replaced by a row, "Another teacher: Add them in Edit".
- Edit: the lines are as drawn, but a tap opens the organiser app's own editor.
- My events: the tabs, and Take card payments, open the organiser app.
- The code step is the existing `EmailCodeProof`, as in job A.
- Added words, not in the drawing: the refusal and retry lines, "Link copied", and the question "Is this you?" for a listed teacher with the same name.
- "Throw away" on the phone's course does not delete the private copy on the account: the server has no call for that. Nobody can see that copy.

## Follow-ups from job A
- An own photo that was unticked still offers "Put back" after "Try another".
- `walk.mjs` waits until sheets stop moving. In `spec/` only the positions inside sheets changed.

## Build rules
1. Saves: one lock (`usePublish`), one server key per course, and answers cannot change while a publish is out. "two taps while the first is open", "no answer keeps everything", "live already with earlier answers".
2. n/a: nothing is merged, copied or moved between records.
3. Loading, error, offline: "the photo does not upload after the save", "no answer keeps everything", "a class with its own time ... a failure is said and tried again".
4. Data shapes: table "what is sent" (weeks missed, two times, moved class, past midnight, free, 1000). More than 100 drafts and past dates: the mockup walk.
5. Changed functions: `loadCourseState` also returns the pages; its one caller still reads `pages` as a number.
6. Typed input: "the session ends mid-way", "a taken name", "another account signs in", "a reload in the middle".
7. n/a: no guard changed. Every reason in the server contract has a case in "every refusal says something or goes somewhere".

## CI steps run by hand
| Step | Result |
|---|---|
| tsc (`tsconfig.app.json`) | 0 errors in `src/`; the 27 in `app/routes` are generated types missing in this sandbox |
| knip, dancer-area isolation, mojibake | pass |
| `check:rpc-typing` | red, no finding in this branch's files |
| unit suite | 49,582 pass; 6 files fail, none of them about this branch: 4 contract tests get "Invalid API key" from the live database, `integrityCouldNotRun` (the same as in job A), and `accountDeletion.contract`, which reads the copy of the admin repo in this sandbox. Not compared with `main` in this run |
| lint chain, `integrity` job, build, bundle budget, `check:lazy-route-css`, e2e smoke | not run here |

Preview: not known from this session.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-31: 54 pages with an owner or manager, 25 accounts with one page, 3 with more than one; 30 courses, 1 of them a draft; 0 rows in `course_everyone_drafts`; both `course_everyone_save_v1` and `course_everyone_details_v1` exist.
- Checks run: 174 tests for this module, 219 with the public cache guard; the mockup walk (124 cases at 390 and 320, 0 failed); the running app with the flag on and a stand-in server, from "Add event" to Live (below).
- NOT verified: a real publish, a real email code, a real upload, a real venue or town lookup, the page as dancers see it afterwards, and a production build with the flag on.
## Phone QA
- Sizes checked: 390x844 and 320x640, in a browser made to act as a phone; nothing spills sideways.
- Walked: Add event, Course, typed answers, own photo, Publish, email, code, page name, page photo, Live, then Back: one key, one publish, two uploads, nothing sent before the code.
- Not verified: a real phone, the Instagram browser, two pages, the venue question, level, teacher and "Not finished yet" in the running app (unit tests only), and the home "Carry on" button in the running app.
