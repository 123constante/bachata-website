# WEBSITE: teacher-area-home

Brief-version: 2
Branch: claude/teacher-area-home from claude/teacher-area-draw
Size: 14 files, 1400 lines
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
src/modules/areas/shared/screens/TeacherHome.tsx
src/modules/areas/shared/screens/SwitchSheet.tsx
src/modules/areas/shared/homeModel.ts
src/modules/areas/shared/useRoleHome.ts
src/modules/areas/shared/look/words.ts
src/modules/areas/shared/look/teacherArea.css
src/modules/areas/home/AreaRoutes.tsx

## What main lacks
- the three-boxes teacher home (My classes, Share my page, My profile) with its CSS -- grep: th-door
- a My classes screen of its own with Share per row -- grep: MyClassesScreen
- a Share my page screen of its own -- grep: SharePageScreen

## Deliverables
1. Teacher and DJ home "three doors": cases h:styles, h:classes, h:nopage, h:none, h:nolineups, h:nodetails, h:notsaved, loading. Order: finish (hidden), wait, tell, add what is needed, share. No photo or city steps on Home.
2. My classes (My events for DJ) screen and the share-later screen: rows open the live event page or Share; "No page yet" rows; Show all.
3. Share my page screen, including hidden, no-copy cases.
4. Add an area / Not a teacher yet screens (cases notyet, noprofile) and the Switch header pill. New addresses join areaPaths so they get no site header or nav, with tests.
5. Update the areas screens test, the areaPaths test and the restyle-a-walk e2e spec for what you changed. teacherArea.css also dresses the Switch sheet used by dancer and organiser headers: use new class names and check those two.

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
