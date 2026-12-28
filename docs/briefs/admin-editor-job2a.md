JOB 2A: dates panel and All dates sheet (Website only). GOAL: the admin and the owner see one date or several, and every button really saves. No new features, no feature switch.

Brief-version: 2

## What main lacks
- A dates panel beside the organiser editor (left column wide, chips on phone) -- grep: DatesPanel
- Find a date, running-out warning and cancel several in the All dates sheet -- grep: DateTools

## Files
- src/modules/organiser/p3/v2/DatesSheet.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/WhenIsItSheet.tsx
- src/modules/organiser/p3/v2/whenModel.ts
- src/modules/organiser/p3/v2/datesSheet.css
- src/modules/organiser/p3/v2/whenIsIt.css
- src/modules/organiser/p3/v2/DateTools.tsx (new)
- src/modules/organiser/p3/v2/DatesPanel.tsx (new)
Size: 11 files, 900 lines
BRANCH: a NEW branch from origin/main, one PR. Never rebase or merge origin/feat/admin-editor (old base, has prototype files). Copy named files with `git show origin/feat/admin-editor:<path>`. prototype/* never lands.
MERGE, NEVER OVERWRITE: main has moved since the drawing (job 1, website#3837). For a file that exists on main, apply only the drawn change on top of main.
FILES:
- v2/DatesSheet.tsx: pass real ws and handlers to DateTools.
- v2/DateTools.tsx (drawing only): wire onCancel. NO Move several button or step in this job. Keep find, Show more, warning, Running since. NO "Put all back".
- v2/WhenIsItSheet.tsx, v2/whenModel.ts, v2/datesSheet.css, v2/whenIsIt.css: hand-added dates survive a rule save.
- NEW v2/DatesPanel.tsx from prototype/admin-editor/screens/admin-editor/DatesPanel.tsx, with the parts of adminModel.ts and admin-editor.css it needs (adminModel imports prototype/admin-editor/shared/dates: use the app's date helpers).
- v2/EditorV2.tsx: mount the panel (900px and wider: left column; phone: chips).
BUG TO FIX (live today): All dates cannot be reached on a live weekly event. EditorV2.tsx passes open={datesOpen && !whenOn} and nothing passes onAllDates (EventShell.tsx). Use datesOpen && !(whenOn && whenOpen), as drawn. Add a test that fails without the fix.
DO NOT TOUCH (night-facts holds or later jobs own): v2/NightBody.tsx, v2/EveryBody.tsx, v2/OneOffBody.tsx, v2/AddDateForm.tsx, screens/DateSheet.tsx, r4/R4EditNight.tsx, raffle files, status sheets, TypeTools, MusicSheet, database, admin repo. Check: git diff origin/main -- <those> is empty.
COMMANDS (exact kind strings; reuse the existing callers):
- Cancel one / No class: occurrence.cancel {cancelled:true, reason}. Show the booked count first.
- Put back cancelled: occurrence.cancel {cancelled:false}. Put back taken off: series.unskip_date {date}.
- Cancel several: admin_bulk_occurrence_command_p5, series envelope at its version, kind occurrence.bulk_cancel {occurrence_ids, reason} via bulkCancelCommand (seriesCommands.ts). Blank reason = "Other". Cap 500. Not event_command_batch_p5.
- Never add series.remove_date to src (moveNotRemove.matrix.test.ts fails).
NUMBERS: booked = tickets_sold + going + guest_list, all from the workspace dates (the drawing counts tickets_sold only: fix). Warning "Only N dates left" when 3 or fewer loaded non-cancelled dates AND list complete (no has_more). Running since uses series.default_start_date and counts loaded past non-cancelled dates.
FAILURES: server refusal = its plain message, row stays, typed reason stays. Network error = "Not saved. Your choices are still here." Not loaded = loading line, never "No dates".
SIX SITUATIONS (each sheet): signed out = sign-in prompt, nothing sent, typed text kept. No signal = the network line, nothing shown as saved. Reload or back = nothing sent. Second save = button disabled while sending, version refreshed after success. Account type = admin and organiser owner see the same buttons; non-member sees the server refusal. Off or not loaded = loading line, buttons disabled.
TESTS (each fails if the behaviour breaks): one per real button; booked-count; 2 dates shows warning, 4 does not; find date; hand-added dates survive a rule save; All dates opens on a live weekly event; no Move several rendered.
WALK: not by the worker (no live walk from cloud); tests only, the window walks before merge.
PRE-PUSH: npm run typecheck, npm run lint, check:rpc-typing, check:p3-refusal-reasons, vitest on v2. Record minutes and redos.
stop after the push and report

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: sign-in prompt, nothing sent, typed text kept
- no signal: "Not saved. Your choices are still here."; nothing shown as saved
- reload or back: nothing sent; screen re-reads the server
- second save: button disabled while sending; version refreshed after success
- account type: admin and organiser owner see the same buttons; non-member sees the server refusal
- off or not loaded: loading line, buttons disabled; never "No dates"
