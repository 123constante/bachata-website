# Organiser editor: false "Saved" and half-applied saves

Brief-version: 2
Size: 10 files, 400 lines

## Aim
An organiser can trust "Saved", and a refused save leaves nothing half changed.
Logic only. No screen, layout or copy design change. No new switch. No database change (stop and report if one is needed).
Start from current origin/main: website PR 3645 already fixed the version pinned after a refused save, silent failures and
flyer/gallery/video saves. Do not redo or undo that.

## What main lacks
- changes: the landed-step cache in runHeld can skip a step and show a false "Saved" -- grep: landed
- changes: venue, night flyer and go-live saves send two commands one by one -- grep: venueToEvent
- lacks: the editor never uses the all-or-nothing command batch RPC -- grep: event_command_batch_p5
- changes: MusicSheet and OrgSheet send a list copied when the sheet opened -- grep: MusicSheet

## Files
src/modules/organiser/p3/v2/editorModel.ts
src/modules/organiser/p3/v2/saveNow.ts
src/modules/organiser/p3/v2/SaveBar.tsx
src/modules/organiser/p3/v2/NightBody.tsx
src/modules/organiser/p3/v2/EveryBody.tsx
src/modules/organiser/p3/v2/GoLiveBar.tsx
src/modules/organiser/p3/v2/MusicSheet.tsx
src/modules/organiser/p3/v2/OrgSheet.tsx
tests for the above

## Bug 1: false "Saved" (confirmed in code)
`editorModel.ts` `runHeld`: `hold.landed` is keyed by step content and grows across failed runs.
Name "Alpha" lands, price fails. Name "Beta" lands, a later step fails. Name set back to "Alpha", Save: the "Alpha" step is
skipped as already landed, the server keeps "Beta", the screen says Saved.
Keep idempotency keys only where a reply may have been lost (the server checks replay before version). Keep `landed` only
for the cancel and programme groups. Fix once in `runHeld` / the save hook so every caller is covered.
A lost reply followed by a retry must still not apply a command twice.
`writePlan` has no production caller: each sheet saves alone.

## Bug 2: half-applied save
Batch only the real two-command saves: venue (`NightBody.tsx` venueToEvent with a date override), flyer (`saveBoth` on a
night, series plus date), and go live with an automatic first date (`GoLiveBar.tsx`, restart + live). NO groups of 100.
Cancel and programme groups stay as they are.
Use RPC `event_command_batch_p5(p_items)` (live on prod, executable by `authenticated`; admin repo caller
`lib/eventCommandP5.ts` `eventCommandBatchP5`, contract in admin migration `20270327160251_event_command_batch_p5.sql`):
items `{ envelope }`; series and occurrence commands only; the first series item carries the version and later ones
inherit it; a refusal undoes all and puts `batch_item:<n>` in DETAIL (parse it as the admin caller does); same
idempotency keys replay.
- Programme saves and the cancel batch are separate RPCs and stay separate. Say in the PR which saves are still not atomic.
- The "Not saved: <part>" line names what was not saved, refused part first. A refusal maps to the same words
  `commandErrorMessage` gives today. Go live keeps its restart refusal wording.
- Check what happens when a series command in the batch changes the version of a date later in the same batch.
- Undo and the "N of M" counts stay truthful.

## Bug 3: stale list in two sheets
`MusicSheet.tsx` and `OrgSheet.tsx` copy the list when the sheet opens. After a version conflict a second Done sends the
old list against the new version and can drop another person's change. Apply the user's adds and removes to the latest list.

## Six situations
- Signed out: a refused save shows the existing error and keeps input
- No signal: including a reply lost after the server applied it; retry does not apply twice
- Reload or Back: n/a because no new state is stored
- Second save: retry and double tap do not write twice; set-back-to-earlier-value saves for real
- Account type: n/a because permissions are unchanged
- Off or not loaded: a save before the workspace re-reads is not refused forever; Undo before the re-read works

## Done
- A test for each bug that fails on current main and passes with the fix.
- `tsc`, lint and the organiser tests green; run the checks CI fails most before the last push.
- PR says in plain words what an organiser would notice.
