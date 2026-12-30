## Summary
An admin can add a missing teacher or DJ by name from the name search and stay on the line-up. A flyer pasted in the admin app arrives in the website editor, and is used only after "Use this flyer". No feature switch and no database change; undo = revert this PR.

**Addresses for the admin app** (open with `window.open`, keep the opener):
- existing event: `/organiser/events/<series id>?pasted=1`
- new event: `/organiser/create?pasted=1`

The page posts `{ type: 'bc-flyer-ready' }` to its opener. Answer once with `{ type: 'bc-flyer', file: Blob }` (JPEG, PNG or WebP, up to 5 MB) from `localhost` or `127.0.0.1`, any port.

## What is wired
- Name search: "add as a new teacher/DJ" row for admins, in every people picker and in festival headliners. Same-name list and second tap, also when only the server knows the name. One request id per name, reused on retry.
- Flyer sheet in the normal editor and in the festival admin page, saved with the editor's own save. On a repeating event it changes the event's flyer, not one night's. On a one-off it changes the date and the event together.
- New event: the picture waits through the questions and becomes the form's flyer.
- A saved draft with nothing unsent leaves on Switch or Add without asking. One with unsent changes still asks.
- A form filled from a link is headed "Read from your link".
- A name-only person is plain text on the public line-up, not a link to a missing page.

## What is not wired
- A course that is still a draft opens in its own course screens: `?pasted=1` shows nothing there.
- A new course or a new festival does not take the pasted flyer. The one-date, weekly and other normal forms do.
- After a reload during the questions of a new event, the pasted picture is gone and has to be sent again.

## Files outside the brief
- `v2/PastedFlyerSheet.tsx` (new): states and data around the drawn sheet, so the drawing stays as drawn.
- `festival/FestivalAdminPage.tsx`: an admin's festival does not use the normal editor, so the sheet is mounted there too.
- `new/useCreateSave.ts`: tells the screens whether everything is on the server.
- `event-page/personHasPage.ts` (new), `PersonChip.tsx`, `WeeksLadderBlock.tsx`: no link for someone without a page. People without a photo cost one extra read per screen; until it answers the link shows as today.
- Tests: `retireEditorDates`, `newNightPage`, `kindKeep`, `createStepsV2.matrix` extended. `scheduleBadgesLinks` only had its fake database changed: it said nobody on the line-up exists, so the new page check removed their links. Its assertions are unchanged.

`NightBody.tsx` was in the brief but needed no change: the shared people group and the editor cover it.

Drawn files: `PeoplePickerScreen` 14 lines added, 2 changed; `FlyerFromAdmin` 1 line changed (`loading="lazy"`, required by the image check).

## Six situations
- [x] Signed out: the sign-in return keeps the full address, `?pasted=1` included (read in the code, not walked).
- [x] No signal: said on screen, the name or flyer stays, trying again works.
- [x] Reload or Back: nothing was saved and nothing says it was.
- [x] Second save: buttons off while sending; one request however often it is tapped.
- [x] Account type: add by name is admin only; the flyer sheet needs editing rights (owner, manager, admin).
- [x] Off or not loaded: the screen as it is today.

## Prototype checklist
- [x] Name search: "add as a new teacher/DJ" row (admin)
- [x] Same-name list and second tap
- [x] Flyer sheet: "Use this flyer", keep the old one, Close, Choose picture
- [x] Each state in the people and adminflyer cases.json

## Verified on real data
- Shapes surveyed: production, read-only counts: 844 events (29 course, 20 festival, 677 one-off, 118 repeating), 651 of them without a flyer; 364 publicly visible people, 127 without a photo; 0 name-only people so far. The live `admin_add_named_person_v1` was read and matches the brief.
- Checks run: full unit suite (48,442 passed). 18 failed: 1 was mine (two file names differing only by case) and is fixed; the other 17 fail the same way on main in this sandbox. Changed areas were run again after the last edits. Typecheck with tsconfig.app.json: 0 errors in branch files. Build, unused-code, dancer-area, mojibake, integrity, legacy-table and chunk-cycle checks pass.
- NOT verified: a real save against production (add by name, or a flyer), and the real admin app sending a flyer. Red here: `lint:architecture`, `check:rpc-typing`, `check:images`, `check:no-social-word` (none names a file line this PR leaves behind); `check:bundle-budget`, `check:first-load-requests` and `check:lazy-route-css` (not compared with main). End-to-end specs were not run.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill.
- Walked: the real components with made-up data in Chromium: add a teacher, add a DJ, same name (found by search, and by the server only), adding, failed, no signal, organiser view; flyer sheet replace, first, saving, failed, picture lost, with a real second window sending the picture; the create address; a name without a page.
- Not verified: a real phone, and the Vercel preview. The sheet inside the full editor was checked by unit test only, because the made-up event crashed the editor in the walk.

## Taps
| Button | Destination | Prototype/OLD |
|---|---|---|
| + Add "name" as a new teacher/DJ | person joins the line-up, search closes | prototype |
| No, add a new teacher/DJ | sends the confirmation, person joins the line-up | prototype |
| A same-name person | that person joins the line-up | prototype |
| Use this flyer | saves, sheet closes, "Saved" | prototype |
| Keep the old one / Not now / Close | sheet closes, nothing saved | prototype |
| Choose picture | phone's file picker, then the same sheet | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiD4fsv8oniBJhFLGfS
