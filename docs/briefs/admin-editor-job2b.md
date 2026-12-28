JOB 2B: one-date card (Website only). GOAL: picking one date shows what is booked and the moves allowed on it, and every button really saves. No feature switch, no new server action, no database, no admin repo.

Brief-version: 2

## What main lacks
- A card at the top of one date (heading line, booked numbers, moves, what differs from usual) -- grep: DateCard
- Copy from a date -- grep: dc-copy

## Files
- src/modules/organiser/p3/v2/NightBody.tsx (card section only)
- src/modules/organiser/p3/v2/DateCard.tsx (new)
- src/modules/organiser/p3/v2/v2.css (only the dc- classes)
- tests under src/modules/organiser/p3/v2/__tests__/
Size: 5 files, 450 lines

BRANCH: a NEW branch from origin/main, one PR. Never rebase or merge origin/feat/admin-editor. Read the drawing with `git show origin/feat/admin-editor:prototype/admin-editor/screens/admin-editor/DateCard.tsx` (dc- css in admin-editor.css beside it). DateCard.tsx moves into v2/ unchanged except small additions; data stays in NightBody or a helper. prototype/* never lands.

WHAT TO BUILD
- Main's NightBody already has cancel, put back, back to usual and Remove: REUSE them. Do not show two of the same button.
- Booked numbers = tickets_sold, going, guest_list from the workspace dates. organiser_raffle_nights_v1 gives raffle entries and winners only. NightHub already shows the raffle tile/row for a picked date: add nothing there.
- Move one: occurrence.move_date {to_date}, occurrence {id, version}; show booked count and the email line first; refusal date_has_people unless acknowledged (reuse MoveDateSheet and its caller).
- Back to usual: occurrence.set_override reset keys null, then occurrence.set_time reset; remove the change line only after both save. NO "Put all back" button.
- Copy from a date (owner click): copies EVERYTHING the sheet promises (venue, times, classes, price, flyer, description, ticket link). copyPatches (flows/change/changeModel.ts) covers only venue, description, flyer, ticket link: add the rest with EXISTING commands. If a field has no existing command, stop and report it; no new server action.
- A venue change sends acknowledge_people the way main does today.

FAILURES: server refusal = its plain message, row stays, typed text stays. Network error = "Not saved. Your choices are still here." A part-done copy says what was and was not copied. Not loaded = loading line.

## Six situations
- Signed out: sign-in prompt, nothing sent, typed text kept
- No signal: the network line, nothing shown as saved
- Reload or Back: nothing sent
- Second save: button disabled while sending, version refreshed after success
- Account type: admin and organiser owner see the same buttons; non-member sees the server refusal
- Off or not loaded: loading line, buttons disabled

NEVER add series.remove_date to src (moveNotRemove.matrix.test.ts fails).
TESTS (each fails if the behaviour breaks): one per button; move with and without acknowledge; copy sends every field; back to usual updates only after both saves.
WALK: not by the worker; tests only, the window walks before merge.
PRE-PUSH: npm run typecheck, npm run lint, npm run check:rpc-typing, npm run check:p3-refusal-reasons, vitest on v2. Record minutes and redos.
stop after the push and report
