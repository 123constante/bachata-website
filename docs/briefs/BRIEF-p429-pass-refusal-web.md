# P429 website: pass holders block Remove, say so truthfully
Size: 5 files, 120 lines
Design: none (db/docs/ci); refusal wording only, no new screen

## Problem
`series.remove` refuses with `invalid_transition: series_has_sales tickets <date>` when a whole-event (pass) order exists.
The server pins it to the first coming night, so our copy says "Cancel that date first". Cancelling never clears a pass order:
the organiser is invited to cancel nights that pass holders paid for.

## Change (website only)
The server will start sending a new kind: `invalid_transition: series_has_sales passes <yyyy-mm-dd>` (separate admin PR, applied AFTER this merges).
Handle it everywhere the other kinds are read. Start: `git grep -n "series_has_sales" src`
(`src/modules/organiser/p3/data/eventPage.ts`, `shared/selfServeErrors.ts`, `p3/v2/eventStatusModel.ts`, `GoLiveBar.tsx`, `useEventStatus.tsx`).
Text for `passes`, everywhere a refusal is shown, no date in it:
"People hold passes for this event, so it cannot be removed here. Ask the Bachata Calendar team to remove it."
No screen for `passes` may offer or suggest cancelling a date, or any refund action that only applies to one night.
Check each reader: an unknown-kind fallback must not swallow `passes` into generic text.
Old kinds keep their exact current text and behaviour.

## Done
- Unit tests: each reader given `passes` shows the text above and no cancel-a-date wording; `tickets` unchanged.
- At most 5 files. No new switch. Push, open the PR, stop and report. Never merge.
