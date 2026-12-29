Brief-version: 2
Branch: claude/editor-missing-screens-3
Lane: careful
Size: 8 files, 250 lines

## Goal
Fix the review findings on Website PR #3870 (admin festival screens). Work on the existing branch at head 51b412fe6 and push to it; the PR is already open. Do not open a new PR. Website repo only.

## What main lacks
- changes: past-date move guard and status button on the admin festival page -- grep: FestivalPage

## What to fix
1. BLOCKING. Moving the first day of a non-draft festival whose date row is before today sends `occurrence.bulk_shift`; the server only touches rows dated today or later, changes nothing and still returns success (`festival/festivalApi.ts` about line 79). "Move the first day" shows for ongoing and ended festivals (`FestivalAdminPage.tsx` about line 72). Do not offer the move when the date row is before today, and say why in plain words.
2. After a part-failed create, `seriesId` stays in sessionStorage, so typing a different festival renames and overwrites the earlier draft, and `set_program` with blank days can wipe sessions added meanwhile (`festivalApi.ts` about lines 141-157). Once "create" has landed, take the admin to that draft, or offer "Start over" with a new id. Never re-send blank days over an existing programme.
3. Owner click 2026-12-29: the admin festival page gets the status button (pause, cancel, end), the same one the other events use (`p3/v2/useEventStatus.tsx`, `EventStatusSheets.tsx`). Reuse it; do not edit those two files unless a festival needs a small addition.
4. Session rows print the stored level word ("improver"). Use the label helper (`levelWord` in `p3/events/programmeSeriesModel.ts`, or `LEVEL_LABEL`).
5. The fixed Share bar with a reason line can cover the bottom of "Copy this festival". Add bottom padding so the last row scrolls clear at 390x844 and 320x640.
6. At 320x640 the walk could not tap "Create draft" on the new-festival form (fine at 390x844). Find the cause (check the disabled reason first, then `elementFromPoint` at the button centre) and fix it.

## Files
`src/modules/organiser/p3/festival/**` and its tests. Nothing else unless a fix cannot be made there; name it in the PR if so. Do NOT touch p3/screens/EventPage.tsx, p3/v2/AdminOnly.tsx, shared/selfServeApi.ts, shared/selfServeErrors.ts (PR #3868 changes them), prototype/, workflows, .env*.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: sign-in screen; typed festival fields kept
- No signal: "Not saved", input kept, Try again
- Reload or Back: nothing half-saved; create keeps the typed fields
- Second save: buttons disabled while saving; a second tap or retry never makes or overwrites a festival
- Account type: admin only; the server refuses others
- Off or not loaded: no switch; loading and error use the standard states; undo = revert

## Tests (each fails if its behaviour breaks)
Past date row: no move offered and no bulk_shift sent; a retry after a part-failed create cannot overwrite the first draft with other typed values; status button is on the admin festival page; level label shown.

## Done when
typecheck, lint, check:rpc-typing and vitest on p3 and shared are green (failures already on main excepted, named); nothing spills sideways at 320; the PR body in docs/handover/editor-missing-screens-3-pr-body.md is updated and lists what was NOT verified. Merge origin/main first if it conflicts. One push. Never merge or approve. Stop after the push and report; last commit subject ends with the [worker-done ...] marker.
