Brief-version: 2
Branch: claude/editor-gaps-screens
Lane: careful
Size: 9 files, 120 lines

## Goal
Fix four review findings on claude/editor-gaps-screens (head d78d9dc9e). Website repo. Add commits on that same branch; no new branch, no PR, no merge. Touch nothing else.

## What main lacks
- Plain words for a refused first-week date -- grep: anchor_date_

## Files
Under src/modules/organiser/: p3/events/eventModel.ts, p3/v2/EveryBody.tsx, p3/v2/OneOffBody.tsx, p3/v2/useEventStatus.tsx, p3/v2/TypeControl.tsx, p3/v2/RepeatSheetV2.tsx, shared/selfServeErrors.ts, and their tests.

## What to build
1. eventModel.ts near line 425, dayChangeCommand: a weekday change keeps the old anchor_date, which the server refuses with a generic error. Drop anchor_date there.
2. EveryBody.tsx (about lines 263 and 273), OneOffBody.tsx (about line 63), useEventStatus.tsx (about line 102): closing the sheet while a save is running hides the refusal. Block Close (button, backdrop, Escape) while busy.
3. RepeatSheetV2.tsx (about line 110): TypeControl passes no onCancelDate, so "Cancel this date" only closes the sheet. Wire it from TypeControl to the existing cancel-date flow.
4. selfServeErrors.ts (about line 284): give every anchor_date_* refusal reason plain words. Read the reason names in the admin contract file if reachable; otherwise match the anchor_date_ prefix with one sentence.

## Six situations (the reviewer ticks each)
- Signed out: n/a, no sign-in change
- No signal: "Not saved", choice kept, Try again; Close works again after the failure
- Reload or Back: the sheet closes, nothing half saved
- Second save: button off while saving; a second tap sends nothing
- Account type: n/a, no access change
- Off or not loaded: n/a, no flag change

## Tests (each fails if its behaviour breaks)
One per finding: weekday change sends no anchor_date; Close does nothing while busy; "Cancel this date" opens the cancel flow; an anchor_date_ refusal shows plain words.

## Done when
The four fixes and tests are pushed to claude/editor-gaps-screens, typecheck and those tests pass, last commit message ends with [worker-done <ticket>].
