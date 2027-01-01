# Handover: teacher-join-build (PARTIAL)

Branch `claude/teacher-join-build` (from `claude/teacher-area-draw`, `origin/main` 48dc9b4 merged in). No PR: the brief says one PR is opened later for all three jobs. Brief: `brief/teacher-join-build:docs/briefs/BRIEF-teacher-join-build.md`. Stopped at the 30% context gate. No redos so far.

**Not ready to merge. Do not show it to anyone as done: the unit tests are red (list below) and no screen has been looked at in a browser.**

## Done (code, in `src/modules/teacher-way-in`)
- `views/TeachJoinShell.tsx` + `views/teachJoin.css`: the one cream frame (`data-testid="teacher-join-screen"`), with `JoinGo` / `JoinQuiet` (both take `to` for a link), `JoinBox`, `JoinErr`, `JoinWait`, `Chips`, `Tick`. `.tj-page` = full-height cream page for use outside `.teach-way`.
- `views/JoinScreens.tsx`: FindYourself, Results (and no result), IsThisYou (and taken), TellUs, TellSentScreen, EmailStep, CodeStep, Refused (why:0-6), TeachName, TeachStyles, NotATeacher, Finished, PageOff, GateScreen, UndoClaim (all undo cases).
- `views/CityAndPhoto.tsx`: TeachCity (live `search_cities_any_v1`, kept over reload), TeachPhoto (live FaceUploader inside the drawn screen).
- `views/PrivateLessons.tsx`: redrawn. No "Skip for now" on the question; "Skip for now" on parts 1 to 3 jumps past all three.
- `TeachPage.tsx`: search runs on "Find my page" and opens a new `results` step; "Send a new code" always shows, with its countdown.
- `TeacherDancerJourney.tsx`, `TeachQuestionsPage.tsx`, `LessonsPage.tsx`, `JourneyFirst.tsx` (gate screen), `UndoClaimPage.tsx` wired to them. "No, I do not teach" saves the No and shows "No problem." only while no page or role exists.
- Removed by owner decision: `FinishedTeacherPage.tsx`, share / see my page / "Not me? Undo this" on the finished page, `unclaimMyClaim`, `pageFacts`.

## Left, in this order
1. **Required check is red**: `npm run check:dancer-area-isolation`. `CityAndPhoto.tsx` imports `dancer-app/.../posterDraft`, not a seam file. Keep the city draft in `draft.ts` instead (or move that read and write into a file already allowed). `scripts/dancer-area-isolation-allowlist.json` still names the deleted `FinishedTeacherPage.tsx` (lines 437, 957).
2. **Tests to update** (run `npx vitest run src/modules/teacher-way-in`). Update them to the new screens; do not loosen them:
   - `TeachPage`: 6. Search now needs a tap on "Find my page", then "Is one of these you?"; Back has one more step; the "Teacher" line under the name is not in the drawing.
   - `TeachQuestionsPage` and `TeacherDancerJourney`: they mock `PosterPhoto` ("Send photo", "Sign in again"); mock `FaceUploader` instead. "Nearly there" is now the "Not saved" screen. The four "finished page" share / undo tests go with the owner decision: replace with "Continue goes to /account/t, draft cleared, reload stays".
   - `LessonsPage`: 2. The saved WhatsApp shows only after WhatsApp is picked; "Message us" is a link.
   - `journeyDoor`: 1. The gate screen comes first, then "Answer it" or "Answer them".
   - `journeyShapes.matrix`: 6. Button "Next" on name, city, styles; title "Where do you live?".
   - New tests to add: late search reply ignored after typing or leaving, decline, skip on parts 1 to 3, gate, admin sign-in on undo.
3. **Not started**: `class-join/ClassJoinPage.tsx`, `class-join/TeacherClaimPage.tsx`, `teacher-claim/ClaimAnyonePage.tsx`, `teacher-claim/TeacherLinkClaimPage.tsx`. Plan:
   - Use TeachJoinShell. Signed out: one button ("Claim my profile" / "Show me on the class" / "This is me"); the tap opens the email step (`CardSignInDoor`, or `/auth` links when `signinDoors` is off). Keep the tap in sessionStorage so a reload reopens the email step, and run the claim once on return without a second tap.
   - Done screens: one "Continue" to `/account/t`. `taken` shows "Already claimed" (live bug). Invite line: "Use the email the organiser has for you, so we can match you."
   - Class join: keep first name, surname and levels over reload in `draft.ts`. A second `no_teacher_profile` after the save = role switched off: show `PageOff`. `SetupPromptCard` step stays exactly as it is.
   - New session keys must be cleared at sign-out: `PERSON_SCOPED_SESSION_KEYS` in `src/lib/personScopedStorage.ts` (outside the brief's files, one line each).
   - Keep the `useSetupScreen` rules: `tests/client/inviteNoNav` and `claimNoNav` pin where the site bar shows. `tests/client/signInCardDoors` needs the first tap added.
4. Walk every case at 390x844 against `journey.html`, and 320 for sideways spill; also the dancer `MoreQuestionsFlow` (TeachList, PartnerIdeal and TeachYears were left in the old look on purpose).
5. `npm run test:unit`, `npm run lint`, tsc, `npm run build`, mojibake, knip. Then inventory coverage (N of N), the six situations, and the tap table.

## Known differences from the drawing
- The "4 of 9" counter is kept in the title bar. The Terms and Privacy links are two links in one line, on the email and code steps.
- A new photo saves itself and goes on, as live; "Next" is for a photo already saved.
- A saved WhatsApp or Instagram on lessons part 3 is shown as text, not in a box, as live.
- The gate says "A few questions" when more than one is missing. The optional extras still follow the must-answer ones, so "one question" can be followed by extras.
- `dup` and `notlistedyet` are drawn in `areas/teacher/teacherProfileCheck`, which this brief does not own: not built here.

## Checks
- tsc run on f84d12a (`tsconfig.app.json`): 0 errors in branch files. Errors remain in `app/routes/*`, which this branch does not touch.
- Tests on f84d12a (way-in, areas/home, setup-profile, teachFirstName): 666 passed, 29 failed (TeachQuestionsPage 10, TeachPage 6, journeyShapes.matrix 6, TeacherDancerJourney 4, LessonsPage 2, journeyDoor 1).
- knip: pass. mojibake: pass (before the last small edits). dancer-area-isolation: FAIL, 1 (item 1).
- NOT run: full `test:unit`, lint, build, any browser walk, any real-data check.
- The repo's `.githooks` are not executable in this cloud clone, so git skipped the pre-commit and pre-push hooks. Nothing was bypassed on purpose, but they did not run.
