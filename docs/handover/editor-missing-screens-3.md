# Handover: editor missing screens 3 (festival) - PARTIAL

Branch `claude/editor-missing-screens-3`, ticket dt_de697f9af758. Brief: `brief/editor-missing-screens-3`.

## Done
- `src/modules/organiser/p3/festival/`: the drawn screens, `festivalModel.ts` (pure edits), `festivalApi.ts` (commands), the admin page and the new-festival form.
- `R4EditorGate` gives an admin the festival page; route `create/festival`; admin link in `WhatAndWhen.tsx`; `admin` prop on `R4FestivalTop`.
- 27 tests in `p3/festival/__tests__`.

## Decisions to check
- Moving: a draft sends `default_start_date`; any other festival sends `occurrence.bulk_shift` for its one date, because `series.upsert` leaves a live date row where it was. Neither sends a pass day.
- The first day cannot be removed (button off, with the reason): every date counts from it. Removing a middle day leaves the other days on their own dates.
- A lone cover can be removed on the festival page; the shared picture grid never allowed that.

## Left
1. BUG at 320x640: the walk could not tap "Create draft" on the new-festival form (it passes at 390x844). `.fe-new` bottom space did not fix it. Find what covers the button in the R4 shell's scroller.
2. Session rows show the stored level word ("improver"); use `LEVEL_LABEL`.
3. Check the end of the festival page can be scrolled clear of the fixed Share bar (the walk's scroll did not move the page).
4. The admin bar has no status button, so pause, cancel and end are no longer on an admin's festival page. The old page is still at `/events/:id/all`. Owner decision.
5. Run `/code-review` (CLAUDE.md asks for one round on screens with saves), `check:images` strict and the rest of the CI steps.

## State
- NO PR is open: `gh pr create` is refused in the cloud session and the ticket forbids `gh api`. The body is ready in `editor-missing-screens-3-pr-body.md` (both PR label checks pass).
- tsc: 0 errors in branch files, on the code in this commit. Unit suite: did not finish. check-knip: no new findings.
