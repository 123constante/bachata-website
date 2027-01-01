# WEBSITE: teacher-join-build-finish

Brief-version: 2
Branch: claude/teacher-join-build
Fix-of: #4002
Size: 15 files, 1100 lines
Design: https://claude.ai/artifact/8ZU92tPyDcaujZ4R55DzQZ (committed: docs/design/teacher-area-redraw/journey.html)
Dev server: none needed

Finishing job. The first worker stopped PARTIAL at its context limit. Owner approved the drawing ("Build this"). No switch, no migration.

## Read first
- Your branch claude/teacher-join-build already has your first half. FIRST run: git fetch origin claude/teacher-area-home && git merge origin/claude/teacher-area-home (all three jobs are merged and clashes resolved there). Never run gh api.
- The handover of the first half is in docs/handover/ (session-handover-2027-01-01-teacher-join-build.md). Read it: it lists what is left.
- docs/design/teacher-area-redraw/journey.html is the truth; specs/<case>.md gives exact sizes and text.
- Commit and push after every step. If context runs short, push and write what is left.

## Files
src/modules/class-join/ClassJoinPage.tsx
src/modules/class-join/TeacherClaimPage.tsx
src/modules/teacher-claim/ClaimAnyonePage.tsx
src/modules/teacher-claim/TeacherLinkClaimPage.tsx
src/modules/teacher-way-in/JourneyFirst.tsx
src/modules/teacher-way-in/views/CityAndPhoto.tsx
src/lib/personScopedStorage.ts
scripts/dancer-area-isolation-allowlist.json

## What main lacks
- invite and claim pages in the one-thing shell -- grep: Already claimed
- a passing dancer area isolation check -- grep: cityDraft
- the asked-for screen kept after the must-answer questions -- grep: returnAfterQuestions

## Deliverables
1. `npm run check:dancer-area-isolation` green: no import of dancer-app posterDraft (keep the city draft in draft.ts); drop the deleted FinishedTeacherPage.tsx from the allow-list.
2. The 29 failing teacher-way-in tests updated to the new screens as the handover says (never loosened), plus the new tests it lists.
3. The four pages not started: ClassJoinPage, class-join/TeacherClaimPage, ClaimAnyonePage, TeacherLinkClaimPage, following the handover plan and the journey.html cases invite, inviteout, classhi, adminlink, used, claimed, dead, off. Class-join set-up card stays exactly as live. Update tests/client (inviteNoNav, claimNoNav, signInCardDoors).
4. Bug P979: JourneyFirst.tsx has `back: AREA_PATHS.areas`, so when the must-answer questions open first the person lands on Your areas, not the screen they asked for (the event return address is lost). Return them to the asked-for address; test it.
5. Walk all joining cases at 390x844 against journey.html, 320 for spill, and the dancer MoreQuestionsFlow.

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
