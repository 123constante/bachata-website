# WEBSITE: teacher-area-edit-finish

Brief-version: 2
Branch: claude/teacher-area-edit
Fix-of: #4001
Size: 15 files, 900 lines
Design: https://claude.ai/artifact/8ZU92tPyDcaujZ4R55DzQZ (committed: docs/design/teacher-area-redraw/journey.html)
Dev server: none needed

Finishing job. The first worker stopped PARTIAL at its context limit. Owner approved the drawing ("Build this"). No switch, no migration.

## Read first
- Your branch claude/teacher-area-edit already has your first half. FIRST run: git fetch origin claude/teacher-area-home && git merge origin/claude/teacher-area-home (all three jobs are merged and clashes resolved there). Never run gh api.
- The handover of the first half is in docs/handover/ (session-handover-2027-01-01-teacher-area-edit.md). Read it: it lists what is left.
- docs/design/teacher-area-redraw/journey.html is the truth; specs/<case>.md gives exact sizes and text.
- Commit and push after every step. If context runs short, push and write what is left.

## Files
src/modules/areas/shared/screens/TeacherDetails.tsx
src/modules/areas/shared/RoleAreaFrame.tsx
src/modules/areas/shared/leaveGuard.ts
src/modules/areas/home/AreaRoutes.tsx
src/modules/areas/__tests__/RoleDetails.test.tsx
src/modules/areas/teacherProfileCheck/TeacherProfileCheck.test.tsx
src/modules/organiser/shared/__tests__/goLiveWalk.matrix.test.tsx

## What main lacks
- the old form tests moved to the one-row addresses -- grep: details/styles
- a unit test for the leave guard with a clean parent form -- grep: leaveGuard.test
- home buttons that open the exact row editor -- grep: details/dj-name

## Deliverables
1. Every failing unit test in src/modules/areas and organiser/shared green (the handover table), moved to the row addresses, never deleted or loosened. Read each failure: some may be real bugs; fix those in the code. Fix the 2 tsc errors in goLiveWalk.matrix.
2. A unit test for the leaveGuard.ts fix (clean parent form, part with unsaved edits).
3. On the home screens, "Add my styles / DJ name / music / photo / city" open their own row editor (details/<row>, slugs in src/lib/areaPaths.ts), not the details list. Test each.
4. Re-walk home, classes, share and every edit screen at 390x844 against journey.html (they now share RoleAreaFrame with both `back` and `bar` props); 320 for sideways spill.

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
