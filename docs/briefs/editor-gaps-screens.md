Brief-version: 2
Branch: claude/editor-gaps-screens
Lane: careful
Size: 15 files, 900 lines

## Goal
Screens for four gaps in the organiser event editor (owner said "build this"): admin can give an event to any live organiser, set every 2 weeks or except-the-last, lock a one-off raffle, and put a live event back to draft. Website repo only. One branch from origin/main, one PR. The server part is a separate admin job built at the same time; the contract is below.

## What main lacks
- An admin organisers sheet that searches every live page -- grep: AdminOrgSheet
- A lock button on a one-off raffle -- grep: AdminRaffleLock

## Spec = the drawn files
Branch origin/feat/editor-gaps (head c6ecc4493), folder prototype/editor-gaps/screens/gaps/. Read with git show; never merge or rebase that branch, and prototype/ never ships.
- AdminOrgSheet.tsx, GapSheets.tsx and gaps.css move into src/modules/organiser/p3/v2/ unchanged: same markup, classes and words. Only import paths and type imports may change; small additions are allowed, a rewrite is not.
- index.tsx shows the wiring; cases.json lists every state to reproduce; data.ts shows the shapes.

## Files
- src/modules/organiser/p3/v2/: AdminOrgSheet.tsx, GapSheets.tsx, gaps.css (new), OrgSheet.tsx, EveryBody.tsx, OneOffBody.tsx, RepeatSheetV2.tsx, TypeControl.tsx, EventStatusSheets.tsx, useEventStatus.tsx
- src/modules/organiser/p3/model/repeat.ts
- src/modules/organiser/p3/events/raffle/RaffleSheet.tsx, RaffleBox.tsx
- src/modules/organiser/p3/data/labels.ts
- src/modules/organiser/shared/selfServeApi.ts and tests
Do NOT touch: p3/festival/, p3/new/ (import from it only), courses screens, prototype/, workflows, .env*.

## Server contract (from the admin job)
- `series_change_blocks_v1(p_series_id)`, admin only: `{"on_sale": bool, "paid": int, "passes": int, "guest_list": int, "raffle": int}`
- refusal reasons `organiser_change_tickets_on_sale` and `draft_has_bookings`: give each plain words
- series.set_recurrence accepts `anchor_date` (ISO date of the first week, every 2 weeks only)

## What to build
1. Organisers: admin gets the new sheet (all pages from fetchPickerRows, live ones only via whoPages); an organiser keeps today's sheet. Replacing the only organiser is one Save. on_sale = blocked state.
2. Repeats: offer every week, every 2 weeks (pick which week: next two dates) and every week except the last, to organisers and admin. The dry run must run for every rule offered, whatever the current rule is. Every caller must pass the pattern through (saveRepeat sends day and end only today). Courses keep no repeat sheet.
3. A dry run with any booked date to be cancelled blocks Save, lists those dates, each linking to the existing "Cancel this date".
4. Raffle: admin gets Lock / Unlock on the one-off raffle sheet only (setRaffleLock); an organiser on a locked one sees the drawn locked words without "You can close it until we pick a winner".
5. Back to draft: admin move from live and from hidden, with confirm. Any count above 0 from the read = blocked state in plain words, no override. Organisers see no change.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign-in screen; no sheet
- No signal: "Not saved", choice kept, Try again
- Reload or Back: the sheet closes, nothing half saved
- Second save: button off while saving; a second tap sends nothing
- Account type: organiser never gets the admin sheet, lock or draft move; the server also refuses
- Off or not loaded: no switch; no save button works until the data is read; a failed check blocks, never allows; undo = revert

## Tests (each fails if its behaviour breaks)
Organiser never sees admin controls; on-sale blocks Save; replacing the only organiser sends one command; every-2-weeks sends interval 2 and anchor_date; except-last is sent from both callers; booked date blocks Save; failed block read blocks draft; typed search kept after a refused save.

## Done when
typecheck, lint, check:rpc-typing, check:p3-refusal-reasons and vitest on p3 and shared are green; every state in cases.json looks like the drawing at 390x844 and nothing spills sideways at 320; PR body lists checks run, what was NOT verified, minutes and redos. One push. Never merge or approve. Stop after opening the PR and report; last commit subject ends with the [worker-done ...] marker.
