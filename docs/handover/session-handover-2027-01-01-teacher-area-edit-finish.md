# Handover: teacher-area-edit finish

Branch `claude/teacher-area-edit`, with `claude/teacher-area-home` merged in. No PR: the brief says one PR is opened later for all three jobs.
Brief: `docs/briefs/BRIEF-teacher-area-edit-finish.md` on `brief/teacher-area-edit`. Ticket dt_38e4d07aaa93.

## Done
- All tests in `src/modules/areas` and `src/modules/organiser/shared` pass (2,715 in the last run, with two neighbouring files). Old long-form tests moved to the row addresses.
- New tests: `leaveGuard.test.tsx` (fails on the old guard), `lessonsAndRows.test.tsx` (lessons flow, every list row's words, kept answers), home buttons, a row opened from the home, 44px on every row.
- Home and share buttons open their own row: styles, dj-name, music, photo, city. Back and Save return to the home, as drawn.

## Real bugs found and fixed
- "Message us" on the home called a function that was no longer exported after the merge (tsc error, dead button). DJs now get the DJ words in that message.
- `leaveGuard.ts`: with two unsaved forms, saving one switched the warning off for the other. It counts forms now.
- "Needed before your events can go live." had gone from the styles, DJ name and music screens. It is back, only while the detail is empty.

## Tests changed on purpose
- Save works on one row, so cases that saved two stores in one tap are now two rows, each sent to its own store.
- An untouched DJ Save is off (the old form sent an error on the DJ name box). The list says what to add.
- Save goes back to the list, which says Saved (was a toast). "(optional)" marks are gone, as drawn.
- The profile check is one question per screen; the area opens after Continue or Done on the saved screen.
- `restyle-a-walk.spec.ts`: details cases use the row screens. `teacher-area-edit-walk.spec.ts` now asserts; it is allow-listed in `check-e2e-spec-coverage.mjs` as a manual walk like its neighbours, so CI does NOT run it.

## Still red, not from this job
- 35 tests in `src/modules/teacher-way-in` (LessonsPage 8, TeachPage 6, TeachQuestionsPage 10, TeacherDancerJourney 4, journeyDoor 1, journeyShapes 6). That folder belongs to the join finishing job; its brief lists 29, so tell it about journeyDoor and journeyShapes. Causes not looked at, except that the LessonsPage "from the teacher details" cases look for the old lessons row.
- `check:dancer-area-isolation`: `teacher-way-in/views/CityAndPhoto.tsx` imports the dancer app's posterDraft (join job, its deliverable 1).
- 17 tests in 5 database-contract files: 17 also fail on origin/main in this cloud box.
- `npm run lint`: 7 links red (no-social-word, architecture, rpc-typing, years-dancing x2, wallclock-brand, journey-grid). The home job recorded the same 7. Not re-run on main here.

## Needs a decision
- A hidden DJ home says "Check your city and save it again", as drawn. That is not true for a DJ: only a DJ detail shows a DJ page. So "Finish your page" opens the list for a DJ (it says what to add); the drawing opens City. The sentence itself is unchanged.

## Does not match the drawing exactly
- The DJ button above. Photo: the shared uploader's example pictures and dark button. City: live picker, not chips. Music: one at a time with Add. Pricing: a longer box.
- The "Needed before your events can go live." line on empty styles, DJ name and music. Profile check keeps the setup header ("Not now"). Site footer stays below each screen.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Add my styles / DJ name / music | details/styles, dj-name, music | prototype |
| Add my photo / Add my city (share) | details/photo, details/city | prototype |
| Finish your page / teacher page (teacher) | details/city | prototype |
| Finish your page / DJ page (DJ) | details list | differs, see above |
| All my details, My profile | details list | prototype |
| Any list row | its own screen | prototype |
| Save on a row | the screen it was opened from | prototype |
| Back on a row | the screen before; asks when unsaved | prototype |
| Back on the list | home, or the returnTo event | prototype |
| Check: Next / Save and open | next question / saved screen | prototype |
| Continue, Done | teacher home | prototype |
| Message us | WhatsApp, new tab | prototype |

No OLD rows.

## Build rules
1 RoleDetails "double tap", "typed while a save runs", "a read that left before the save". 2 n/a. 3 RoleDetails "six situations", RoleHome failed reads. 4 lessonsAndRows row table, areas.fixpass 200 rows. 5 callers of messageUs, useLeaveGuard, TeacherDetails checked. 6 RoleDetails "a reload gives back", "Back and a reload ask first", "no signal". 7 leaveGuard.test.

## Verified
- Walks at 390x844 and 320 on made-up data: 81 cases, nothing spills sideways. 80 passed in one run; the last one passed after its own steps were corrected.
- Flows in a browser: lessons, bio (reload, Back), check, home to a row, DJ save, no signal, teacher role refused with Message us.
- Production build passes. Knip and mojibake pass.
- tsc run on the tree of the last code commit: 0 errors in branch files.

## Not verified
- Real production data: no shape survey was run.
- The photo cases in a browser (not a face, two people, upload failed): covered only by component tests with a stand-in uploader.
- Signed out in a browser (component tests only). A real phone. Independent review.

## Next
1. Join finishing job: the 35 tests and the isolation check above.
2. Shape survey on production (counts only), then the one PR for all three jobs, with an independent review.
