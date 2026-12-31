Anyone, signed in or not, can go from "What kind is it?" to Preview at `/add-course`, from a flyer, a link or by typing. Everything is kept on the phone. Behind `courseEveryone` (`VITE_ENABLE_COURSE_EVERYONE`, off): while off there is no route, and nothing links to it yet.

Brief: `brief/course-everyone-wire-a:docs/briefs/course-everyone-wire-a.md`. Handover: `docs/handover/course-everyone-wire-a.md`.

## What to know
- The drawn screens moved into `src/modules/organiser/course/`; the mockup now imports them from there. Its own walk (124 cases, 390 and 320) still passes.
- Publish with nothing missing calls `onPublish(draft)`, which job B fills. Until then the tap does nothing.
- A reload during a read shows "Try again". It does not send a second read, because a new person has 2 a day.
- Small edits outside the module: the emailed link comes back to `/add-course`, the "finish your profile" hop waits there, and a chosen sign-out clears the draft and photos. If a session ends without a sign-out, the draft stays on that phone.

## Where the screens differ from the drawing
- Code step: this is the existing `EmailCodeProof`, so its words and its Confirm / Resend row differ from the drawn "Next".
- "+ Add a date" opens a small sheet with a date box; the drawing added made-up dates.
- The photo box and the reading picture show the person's own picture.
- Added lines: a warning when the phone cannot keep answers or the photo, why a picture will not open, and "Add a venue" when the venue list fails.
- "Is it the same place?" shows only for the same name or full postcode. People who run a page do not see "You can read 2 a day".
- The drawn "slow" state of the reading screen is not used: its button would start a second read.
- A flyer read does not fill the number of classes unless every date is printed, because the reader does not return a count.

## Two repo tests changed
`consistency.matrix` (no short day names) and `fpar.copy.matrix` (no "Put back") each gained one named exception for these screens, the way both already list earlier frozen drawings. The approved drawing says "Tue 12 Jan" and "Put back". A third rule ("never Press") is met by the words: the share screen now says "Tap and hold".

## Build rules
1. Saves: phone only here. One read lock per phone, late replies fill only empty answers: "two taps on a link start one read", "Cancel drops the late answer", "typed in another tab while this one reads".
2. n/a: nothing on the server is merged, copied or deleted.
3. Loading, error, offline: "a refused read keeps the photo and opens typing", "a venue list that fails can be tried again", "no signal".
4. Data shapes: tables in `rules.test.ts` (empty, wrong shape, past, begun, 16 dates); walk with 140 venues.
5. Changed functions: `toBase64` and `asFlyerRead` are only exported.
6. Typed input: "a new visit shows the first screen with Carry on; a reload opens the same screen", "signed out with a flyer", "storage that refuses is said on the screen".
7. n/a: no guard changed.

## CI steps run by hand
| Step | Result |
|---|---|
| tsc (`tsconfig.app.json`) | 0 errors |
| build | pass |
| knip, dancer-area isolation, mojibake, chunk cycles, legacy tables, legacy RPCs | pass |
| lazy-route css, bundle budget, first-load requests, `lint:architecture`, `check:images`, years-dancing | fail here, and fail with the same output on `origin/main` in the same sandbox |
| unit suite, lint chain, integrity | integrity passes. Lint: 8 of 40 links failed. One finding was this branch's (`check:rpc-typing`) and is fixed. What is left is not from this branch: rpc-typing, onboarding-write-doors, no-social-word, architecture, years-dancing (2) and journey-grid give the same findings on `main`, and wallclock-brand names only `BachataWeekend.tsx`, not touched here. Unit: 5 files fail here for the sandbox: 4 call the live database, which it cannot reach, and `integrityCouldNotRun` checks tooling this branch does not touch (not compared with `main`) |

## Verified on real data
- Shapes surveyed: read-only counts on production: 81 venues, none without a name or postcode, 4 without an address, no repeated names; `course_everyone_state_v1` exists there.
- Checks run: 107 tests for this module; browser walk of the running app with a stand-in server and a real QR code on a flyer picture (steps above and below).
- NOT verified: a real flyer or link read, a real email code, a real emailed link in a second tab, the two-page and manager accounts beyond unit tests, a build with the flag on, and the GitHub check results.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill, sheets measured after their slide.
- Walked: flyer > email > reload > code > reload > read > check > gaps > ready, reload on each, phone Back, one class, dates I pick, venues, photo, reading limit, new visit, no signal.
- Not verified: a real iPhone or Android phone, Instagram or WhatsApp in-app browsers.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDp2bhBDonA3z2eZHS
