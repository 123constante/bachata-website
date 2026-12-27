# Handover: teacher way in, part 2 (PR #3811, branch claude/teacher-way-in-finish)

Done: `/teach/questions`, finished page, `/teacher-claim/undo/:id`, words with the "page taken" report, tests, inventory
(`docs/design/teacher-way-in/INVENTORY.md`). The PR text is in `docs/handover/teacher-way-in-finish-pr-body.md`.

tsc run on the final code: 0 errors in branch files.

Left:
1. Brief item 7 in `PosterSteps.tsx` (P773, P774, P777). The isolation check refuses that file next to files outside
   its allow-list. Way on: a PR that changes only `src/modules/dancer-app/`, or an orchestrator decision on the list.
   City match inside a name also needs `search_cities_any_v1` to match inside (it matches the start only).
2. P776 for the ordinary sign-up is in `OnboardingV3.tsx` (its step is not in the address), outside the shared steps.
3. Admin repo: city rows for Scotland, Wales, Northern Ireland, Croydon, Watford; `report_teacher_page_taken_v2`.
4. Before the flag goes on: one real claim, undo and photo on a phone.

Know this: never save teacher answers for a new page before `ensure_my_teaching_role_v2` (`TeachQuestionsPage` finish).
