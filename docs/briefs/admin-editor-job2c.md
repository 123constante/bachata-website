JOB 2C: Move several dates, and a confirm step on Copy (Website only). GOAL: admin and owner can move several picked dates, booked people are emailed, the screen says who was and was not emailed; Copy no longer saves on one tap. No feature switch, no database, no admin repo, no new server action.

Brief-version: 2

## What main lacks
- Move several in All dates -- grep: onMove (v2/DateTools.tsx)
- A confirm step before "Copy changes from another date" saves -- v2/DateCard.tsx pick() calls onCopy at once

## Files
- src/modules/organiser/p3/v2/DateTools.tsx
- src/modules/organiser/p3/v2/DatesSheet.tsx
- src/modules/organiser/p3/v2/DateCard.tsx
- src/modules/organiser/p3/v2/NightBody.tsx (copyFrom only)
- src/modules/organiser/p3/v2/copy.ts, datesSheet.css, v2.css (only what these two changes need)
- tests under src/modules/organiser/p3/v2/__tests__/
Size: 7 files, 450 lines

BRANCH: a NEW branch from origin/main, one PR. Never rebase or merge origin/feat/admin-editor. Read the drawing with `git show origin/feat/admin-editor:src/modules/organiser/p3/v2/DateTools.tsx` and apply only the Move several part on top of main. prototype/* never lands.
DO NOT TOUCH: v2/EditorV2.tsx (another job holds it), v2/EveryBody.tsx, v2/OneOffBody.tsx, raffle files, status sheets.

MOVE SEVERAL (owner click: booked people are emailed)
- Picked-date events only, as drawn. Weekly and monthly events do not show the button.
- Command: admin_bulk_occurrence_command_p5 with kind occurrence.bulk_shift {occurrence_ids, shift_days}, through bulkShiftCommand in shared/seriesCommands.ts (same path the bulk cancel already uses; series envelope at its version). Cap 500.
- Before sending: show how many dates move, how many places are booked on them (tickets_sold + going + guest_list from the workspace dates), and that booked people get an email. One more tap sends.
- After: the reply data is {shift_days, notices: {queued, people, no_address, guest_list_unreached}}. Say in plain words how many people will be emailed (people) and how many could not be (no_address, which already includes the guest list). No notices key = say nothing about email.

COPY CONFIRM (owner click 2026-12-28, approved change to the drawing)
- Picking a source date only READS. Then show what will change (the same words list copyFrom builds: ticket prices, venue, flyer, description, ticket link, classes and times), in the same sheet, with one button to copy and one to go back.
- Only the copy button saves. It reads both dates fresh again before sending; if the list of changes differs from what was shown, show the new list and ask again.
- "Already the same", locked prices and bad rows stay as messages, with no copy button.

FAILURES: server refusal = its plain message, ticked dates and typed text stay. Network error = "Not saved. Your choices are still here." A part-done copy says what was and was not copied. Not loaded = loading line.

## Six situations
- Signed out: sign-in prompt, nothing sent, ticked dates and typed number kept
- No signal: the network line, nothing shown as saved
- Reload or Back: nothing sent; Back from the confirm step returns to the list
- Second save: button disabled while sending, version refreshed after success
- Account type: admin and organiser owner see the same buttons; non-member sees the server refusal
- Off or not loaded: loading line, buttons disabled

NEVER add series.remove_date to src (moveNotRemove.matrix.test.ts fails).
TESTS (each fails if the behaviour breaks): bulk shift sends exact ids and shift_days once; no button on a weekly event; booked count shown before send; emailed and not-emailed words from the reply; second tap sends nothing; picking a copy source sends nothing; copy button sends; changed list asks again.
WALK: not by the worker; tests only, the window walks before merge.
PRE-PUSH: npm run typecheck, npm run lint, npm run check:rpc-typing, npm run check:p3-refusal-reasons, vitest on v2. Record minutes and redos.
stop after the push and report
