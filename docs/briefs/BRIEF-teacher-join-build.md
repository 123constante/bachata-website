# WEBSITE: teacher-join-build

Brief-version: 2
Branch: claude/teacher-join-build from claude/teacher-area-draw
Size: 14 files, 1500 lines
Design: https://claude.ai/artifact/8ZU92tPyDcaujZ4R55DzQZ (committed: docs/design/teacher-area-redraw/journey.html on claude/teacher-area-draw)
Dev server: none needed

Owner approved this drawing ("Build this"). New layouts, today's look, one thing at a time. No switch, no migration, layout and flow only.

## Read first
- git fetch origin claude/teacher-area-draw and start your branch from it. Never run gh api; read files with git.
- docs/design/teacher-area-redraw/journey.html: THE truth. Open it in Playwright at 390x844, pick a screen in the #jump box.
- docs/design/teacher-area-redraw/specs/<case>.md: exact sizes, colours and text per screen (":" in a case name is "_"). Build from these, never from a description.
- docs/design/teacher-area-redraw/FEATURE.md: journeys, situations, owner decisions. It is the checklist.
- prototype/teacher-area/screens/: early screen files. Reuse and move them into src/, but where they differ from journey.html, journey.html wins (home is now "three doors": they are out of date there). Screen files only show what they are given; data stays in its own file.

## Inventory first
Read docs/design/teacher-area-redraw/INVENTORY.md. Before changing code, list each live screen, state and button your job covers, and report coverage (N of N kept, moved or dropped by an owner decision) in your result.

## Files
src/modules/teacher-way-in/TeachPage.tsx
src/modules/teacher-way-in/TeachQuestionsPage.tsx
src/modules/teacher-way-in/LessonsPage.tsx
src/modules/teacher-way-in/TeacherDancerJourney.tsx
src/modules/teacher-claim/ClaimAnyonePage.tsx
src/modules/teacher-claim/TeacherLinkClaimPage.tsx
src/modules/class-join/ClassJoinPage.tsx
src/modules/class-join/TeacherClaimPage.tsx

## What main lacks
- the approved one-thing-per-screen joining screens with the city picker drawn in journey.html -- grep: teacher-join-screen
- the single sent-message screen after Tell us it is you -- grep: TellSentScreen
- one shared joining screen shell for these pages -- grep: TeachJoinShell

## Deliverables
1. Find yourself, no result, not listed, searching, no signal, the email and code screens (cases find, noresult, s:* for find/email/code, code errors, toomany) with a way back to the calendar.
2. Questions (more, gate, j-who and private lessons parts 1 to 3, q3 photo) one thing per screen; no "Skip for now" on the private-lessons question. "Add my teacher area" then "Do you teach bachata?" keeps asking. teacher-way-in parts also show in setup-profile MoreQuestionsFlow on dancer screens: check those still look right.
3. Invite, class invite and link-from-us screens (cases invite, inviteout, classhi, adminlink, used, claimed, dead, off, dup, notlistedyet, why:*, undo*): one button each; invite says email only; the four finished screens only confirm with one Continue. The class-join set-up card stays exactly as live.
4. Tell us it is you and Message sent.
5. Joining stays cream. Typing is kept over reload (reuse draft.ts), including class join. Live rules stay: "Jo" cannot finish joining; invite asks no dance styles; a newcomer saying no to teaching is not offered DJ.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: signed out goes to /auth (or shows today's sign-in card) and returns to the same screen with typed input kept.
- No signal: the screen says it could not load or save, keeps what was typed, and offers Try again.
- Reload or Back: typed input survives reload and Back (reuse draft.ts in the teacher-way-in module); Back never repeats a save.
- Second save: the button is busy while saving; saving an untouched record sends nothing (except the live rule that Save turns on a hidden page).
- Account type: teacher and DJ use the same area screens with their own words (never "students" for a DJ); a dancer without the role gets the add-area screen.
- Off or not loaded: loading shows the skeleton; a failed read shows the error state, never fake empty or fake Live; a switched-off teacher is told so with "Message us".

## Prototype checklist
- [ ] Every element and tap on each of your screens in journey.html exists in the app and goes where the drawing goes.
- [ ] Each screen has one main thing and one orange button.
- [ ] End your report with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Rules
- Do NOT open a PR. Push your branch only; one PR is opened later for all three jobs.
- Only the Files above plus their tests and new files or small neighbours in the same folder. Other jobs own the other folders.
- Source files over 2 KB go through scripts/safe-edit.py or scripts/safe-write.py. HTML entities in JSX, no raw Unicode punctuation. px sizes, not rem.
- Before the last push run: npm run test:unit, npm run lint, npx tsc --noEmit -p tsconfig.app.json, npm run build.
- Walk your screens in a local build at 390x844 with made-up data against journey.html; nothing spills sideways at 320. List any screen that does not match exactly and why.
- Report: minutes taken and how many redos.
