## Summary
Teacher way in, part 2 of 2 (brief: `docs/briefs/BRIEF-teacher-way-in-finish.md`). Behind `teacherWayIn` (off), except the undo page.

- `/teach/questions`: teacher questions first, then the live sign-up's dancer questions that have no saved answer, then the finished page (share, see my page, "Not me? Undo this").
- `/teacher-claim/undo/:id`: the page the owner's claim email opens, flag on or off. Nothing is undone before the tap.
- "Page taken": the typed words go with the report (`report_teacher_page_taken_v2`), kept with Try again after any error.
- For a page made here, no teacher answer is saved before `ensure_my_teaching_role_v2`: `save_my_role_v1` creates the teaching role itself, so saving earlier would skip the "already listed" check.

## Please check
- **Item 7 of the brief is only partly done. `PosterSteps.tsx` is not changed.** The dancer-area isolation check fails any PR that changes that file together with files outside its allow-list, and the list is the orchestrator's to widen. Done inside the new page: phone Back is one step, partner is not asked again after No, a line for a town that is not in the list, and a line saying a face photo and questions are coming and who sees name, city and photo. Left: city match inside a name, years wording, error advice, Retry on an empty styles list, and the ordinary sign-up's phone Back and resume.
- **P773 needs city rows, not only a screen change.** Prod has 70 UK cities: none in Scotland, Wales or Northern Ireland, and no Croydon or Watford.
- **`report_teacher_page_taken_v2` is not on prod yet.** It must ship before the flag goes on; until then sending the words shows an error with Try again.
- Two new allow-list entries for the two new pages, the same kind #3809 added, and one lazy-CSS entry for the existing photo step's stylesheet.
- 21 files, over the brief's 15: tests, the two guard lists, and three small route/banner/header files the new addresses need.
- Test changed: `/teach` tests now expect `report_teacher_page_taken_v2` with the words, as the brief asks.
- Different from the drawing: no "See my page" when the teacher role is switched off (there is no page to open); the "waiting for your organiser" state is not built (nothing sets it).
- A claimed page whose listing has only a shown name keeps an empty first name, so the site can still ask that person to finish their profile.

## Verified on real data
- Shapes surveyed: read-only counts on prod, 2026-12-27: teaching people by claimed, first name, surname, shown name, city, photo, role on/off, years and private lessons (top 16 shapes); saved private-lesson words and styles; UK cities; the live definitions of the claim, undo, role and city functions.
- Checks run: 90 tests in the module, including a table of person shapes; offline unit set in 4 shards: 45,209 passed and 6 failed, 1 of them caused by this branch, fixed and re-run green, and 5 in `tests/integrityCouldNotRun.test.ts` that fail the same way on main in this sandbox; tsc 0 errors; knip, hook lint, isolation and mojibake pass. Same result as main in this sandbox: rpc-typing, wallclock-brand, architecture lint, images, bundle-budget, and 27 older lazy-CSS lines. First-load-requests could not measure here.
- NOT verified: a real claim, undo or save against prod (read-only access); the live-database contract tests; the edge-TTL tests; GitHub check results; the Vercel preview.

## Phone QA
- Sizes checked: 390x844 and 320x640, Chromium with a made-up backend; nothing spills sideways.
- Walked: not listed from name to finished page, including the "Is this you?" offer and "No, not me", reload and phone Back; claimed page skipping everything, reload, then "Not me? Undo this"; switched-off page; undo page ask, done, already undone, not admin, no such claim, signed out; flag off = not found.
- Not verified: a real phone, the phone's share sheet, and a photo upload on this route (the walk marked the photo as saved). The partner sheet's Close is 38px high; that is the existing live sheet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiE3yzJVG34TKmPJs13
