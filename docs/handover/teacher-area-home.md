# teacher-area-home (brief: docs/briefs/BRIEF-teacher-area-home.md)

Branch claude/teacher-area-home. No PR: the brief says one PR is opened later for all three jobs.
No switch, no migration. No database writes were made.

## Done
- Teacher and DJ home "three doors" (h:styles, h:classes, h:nopage, h:none, h:nolineups, h:nodetails, h:notsaved, loading).
- New addresses /account/t|dj/classes and /account/t|dj/share (in isRoleAreaPath, with tests).
- Add-area, "You said no" and no-dancer-profile screens; role pill "Teacher / Switch" with new class names.

## Tap table
| button | destination | source |
|---|---|---|
| Calendar | / | prototype |
| Teacher/DJ Switch pill | live Switch sheet | prototype |
| event name on Home or a My classes row | live event page | prototype |
| Tell my students / dancers; Share <date>: <event> | phone share sheet | prototype |
| row Share | phone share sheet | prototype |
| My classes / My events door | .../classes | prototype |
| Share my page door or button | .../share | prototype |
| My profile door; All my details; Finish your page | .../details | prototype |
| Add my styles / DJ name / music | .../details (the one-row editor address belongs to the details job) | prototype, not exact |
| Add my photo / city (hidden Share screen) | .../details (same reason) | prototype, not exact |
| Share (Share screen) | phone share sheet | prototype |
| See my page | public page | prototype |
| Show all N | same screen, all rows | prototype |
| Add my teacher/DJ area | "Do you teach / DJ?" sheet (owner: keeps asking) | prototype |
| Skip for now | stores No, shows "You said no" | prototype |
| Finish your dancer profile; Message us | /finish-profile; WhatsApp | prototype |
| Back (classes, share, add-area) | Home; Home; Your areas | prototype |
No OLD rows.

## Where it does not match the drawing exactly
- The two "not exact" rows above. Point them at the row editors when that job lands.
- Show all: ten rows first (live rule); the drawing's three rows are made-up data.
- DJ role colour stays the live one (drawing uses teal). Bell and footer are the live ones.
- Photo circles show the photo or initial where the drawing writes "ME".
- Signed out and "no signal" use today's cards.

## Inventory (INVENTORY.md, my rows)
A1: not added, said no, finish, next, Live/Hidden, details not loaded, edit details, share page,
see page (moved to Share screen), own-classes note, empty line-up, no page, loading, line-up error,
areas error: 15 of 15 kept or moved. A5 add sheet kept. A9 signed out kept. 17 of 17.

## Six situations
Signed out: returnTo tested on Home, classes, share. No signal: error + Try again. Reload/Back: no typed
input on these screens; each has its own address. Second save: only "Skip for now" saves here (button off,
one write, tested). Account type: DJ words tested. Off/not loaded: skeleton and error tested.
NOT covered: a switched-off teacher is not told on these screens. The app cannot tell "switched off"
from "no teaching role" (teacher-way-in/journeyDoor.ts); the saving screens still say it.

## Build rules
1 RoleHome.test "Skip for now: two taps, one write" (server write repeats safely; a late reply only re-reads).
2 n/a. 3 RoleHome.test loading / failed / offline cases. 4 RoleHome "My classes, 10/11/130",
areas.fixpass 200 rows, long names in the walk; past and cancelled are removed by the server.
5 old tests rewritten to the drawn words and layout (not loosened): RoleHome, RoleDetails, areaBar,
areas.{screens,fixpass,notAdded,statusMeter,restyle}, releaseBSeams.empty, teacherShare, switchPillAreas
(teacher/DJ pill has no face as drawn; face checks moved to the dancer pill), restyle-a-walk e2e.
6 n/a. 7 n/a.

## Checks
- tsc run on e3f287a: 0 errors in branch files.
- npm run test:unit: 49767 passed, 17 failed in 5 files this branch does not touch (the database contract tests and
  integrityCouldNotRun, which need things this cloud box does not have). knip, dancer-area isolation, mojibake: pass.
- npm run build: ok. restyle-a-walk: 27 passed. Walk at 390 and 320 on made-up data, nothing sideways.
- npm run lint: 7 links red, all in files this branch does not touch (no-social-word, architecture,
  rpc-typing, years-dancing x2, wallclock-brand, journey-grid). eslint on branch files: 0 errors.

## Not verified
Real production data shapes (no survey run), a real phone, real share sheet, the Switch sheet seen with its
live flags on in dancer and organiser headers (its rules and class names are unchanged; tests pass),
the no-dancer-profile screen in a browser.

## Next
The details job, then the one PR; point the "not exact" taps at the row editors; phone test.
