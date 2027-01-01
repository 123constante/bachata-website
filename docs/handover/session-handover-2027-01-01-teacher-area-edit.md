# Handover: teacher-area-edit (PARTIAL)

Branch `claude/teacher-area-edit` (from `claude/teacher-area-draw`). No PR: the brief says one PR is opened later for all three jobs.
Brief: `docs/briefs/BRIEF-teacher-area-edit.md` on `brief/teacher-area-edit`. Stopped by the repo context gate (30%).

## Done (in the code, walked at 390x844 and 320 with made-up data)
- Edit details is a list (`screens/TeacherDetails.tsx`), rows and words in `detailsRows.ts`. Route `details/:row?`; slugs in `src/lib/areaPaths.ts`.
- One screen per row (`screens/RowEditor.tsx`, `RoleProfilePage.tsx`). `useRoleDetailsForm(role, row)` sends only its own row. Suggested styles are ticked only on the styles row.
- Private lessons (`lessonsRows.ts`, `useLessonsRow.ts`, `screens/LessonRows.tsx`): the last of the three saves Yes with it; unfinished = "Not finished".
- `screens/YourPhoto.tsx`, used by the photo row and the profile check.
- Profile check: one missing thing per screen (`?check=`), Back between them, then a finished screen.
- Typed input survives reload (`rowDraft.ts`, session key `teach.rows`, cleared at sign-out). Discard drops it.
- `leaveGuard.ts`: a clean parent form no longer hides a part that has unsaved edits. Found by the walk; has no unit test yet.

Flows run in a browser: lessons (three saves, Discard, "Not finished", Yes), bio (reload, Back, Keep editing, Save), check (Back, reload, save). Payloads were right.

## Open: unit tests are RED (152 failed in the areas and teacher-way-in run)
The old tests open `/details` and expect one long form. Move each to its row address; do not delete or loosen.
| File | Failed |
|---|---|
| `areas/__tests__/RoleDetails.test.tsx` | 63 of 70 |
| `areas/teacherProfileCheck/TeacherProfileCheck.test.tsx` | 29 of 40 |
| `areas/__tests__/areas.screens.test.tsx` | 21 of 42 |
| `areas/__tests__/areas.leaveBlocker.test.tsx` | 13 of 13 |
| `areas/__tests__/areas.teacherStyles.test.tsx` | 10 of 39 |
| `teacher-way-in/__tests__/LessonsPage.test.tsx` | 7 of 15 (cause not looked at) |
| `areas/__tests__/areas.restyle.test.tsx` | 5 of 10 |
| `areas/__tests__/areas.fixpass.test.tsx` | 2 of 25 |
| `organiser/shared/__tests__/goLiveWalk.matrix.test.tsx` | 2 of 44, and 2 tsc errors |

Some failures may be real bugs, not only old addresses: read each one.

Behaviour that changed on purpose, so its tests must change (say why in the PR):
- A DJ page not on yet: Save with nothing changed is off. The list says to add one DJ detail (it was an error on the DJ name box).
- A teacher page not on yet: Save says "Save and show my page" only once photo and city are there.
- Emptying all styles, or all music, is refused, as drawn.
- Save goes back to the list, which says "Saved" (it was a toast on the form).

## Next
1. Move the tests over. Add: lessons rows table, `rowValue` table, rowDraft, the two-guards case, held-open save with typing, areaPaths rows (teacher, DJ, unknown), AreaRoutes row addresses.
2. Update `tests/e2e/restyle-a-walk.spec.ts` (`teacher-details` and `dj-details` wait for `save`, now `measure`). Turn `teacher-area-edit-walk.spec.ts` logs into `expect`.
3. Walk the photo cases (not a face, two people, upload failed), signed out, no signal, switched off, and DJ saves. None was walked.
4. `lessonsLines` in `detailsModel.ts` is used only by its test now.
5. Live shape survey on prod (counts only), INVENTORY coverage count (N of N), review.
6. Full gates: `test:unit`, `lint`, `tsc`, `build`, knip, mojibake, isolation.

## Does not match the drawing exactly
- Photo: the shared uploader keeps its own example pictures and dark "Upload photo" button. The drawing has one chip, and an orange button on the check.
- City: the live searchable picker, not chips.
- Music: one at a time with Add, not commas. Pricing: a longer box, not one line.
- DJ has no "Leader or follower" row: nothing stores it for a DJ.
- Profile check keeps the live setup header ("Not now"), which the drawing does not show.
- Site footer stays below each screen.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Any list row | its own screen | prototype |
| Who and where / Area and price / How do students ask | its own screen | prototype |
| Save | back to the list (lesson parts: back to Private lessons) | prototype |
| Back on a row | the screen before, asks when unsaved | prototype |
| Back on the list | home, or the `returnTo` event | prototype |
| Bachata Calendar | `/` | prototype |
| Check: Next / Save and open my teacher area | next thing / finished screen | prototype |
| Check: Back | thing before, or Your areas | prototype |
| Continue, Done | teacher home | prototype |
| Message us | WhatsApp, new tab | prototype |

`/account/t/lessons` (the old picker) still has its address; nothing on these screens links to it.

## Verified / Not verified
- Verified: the browser flows above, no sideways spill at 320 or 390 on 21 screens, mojibake and dancer-area isolation pass.
- Not verified: everything under Open and Next. Nothing was checked against real data. Lint and build were not run.
- tsc (`-p tsconfig.app.json`) run on the tree of the last commit: 0 errors in the files this branch changes; 2 errors in `goLiveWalk.matrix.test.tsx`, which this branch causes and has not fixed. Knip: no new findings.
