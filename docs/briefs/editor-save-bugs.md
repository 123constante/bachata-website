# Organiser editor: three save bugs

## Aim
An organiser can trust "Saved", a refused save leaves nothing half changed, and a picked flyer survives a reload.
Logic only. No screen, layout or copy design change. No new switch. No database change (stop and report if one is needed).

## Corrections after independent critique (owner picked this, 2026-12-25). These OVERRIDE the text below.
- MAIN bug: `runHeld` pins the old series version after ANY failed save (`editorModel.ts` `h.seriesVersion ?? seriesVersion`),
  so later event-wide saves are refused until reload. Always send the freshest version; keep idempotency keys only where a
  reply may have been lost (the server checks replay before version). First failing test: conflict, then retry.
- `writePlan` has no production caller: each sheet saves alone. Only batch the real two-command saves: venue
  (`NightBody.tsx` venueToEvent with a date override), flyer (`saveBoth`), and go live with an automatic first date
  (`GoLiveBar.tsx`, restart + live). NO groups of 100. Cancel / session groups stay as they are (keep `landed` for them only).
- Parse `batch_item:<n>` as admin `lib/eventCommandP5.ts` `eventCommandBatchP5` does.
- Flyer: store by user id and draft id; delete only after the cover upload lands, not when the event is created; keep it
  across an expired session, clear it on a chosen sign-out; drop orphans with no draft.
- The typed create draft (`p3-create-draft` and its `:early`, `:sent` keys) is not cleared on sign-out: add it to
  `src/lib/personScopedStorage.ts`.
- Also test: Undo tapped before the page re-reads; created draft whose cover upload failed, then reload; lost reply.

## Bug 1: false "Saved" (confirmed in code)
`src/modules/organiser/p3/v2/editorModel.ts` `runHeld`: `hold.landed` is keyed by step content and grows across failed runs.
Name "Alpha" lands, price fails. Name "Beta" lands, a later step fails. Name set back to "Alpha", Save: the "Alpha" step is
skipped as already landed, the server keeps "Beta", the screen says Saved.
The held series version also stays in use after the workspace re-reads a newer one; check that a retry cannot be refused forever.
Fix once in `runHeld` / `useV2Save` (`SaveBar.tsx`), so every caller is covered (`useSaveNow`, `EditorV2`, `TicketsV2`).
A lost reply followed by a retry must still not apply a command twice.

## Bug 2: half-applied save
`runPlan` sends the series and date commands one by one. Send them in one all-or-nothing call: RPC
`event_command_batch_p5(p_items)` (live on prod, executable by `authenticated`; admin repo caller
`lib/eventCommandP5.ts`, contract in admin migration `20270327160251_event_command_batch_p5.sql`):
items `{ envelope }`; series and occurrence commands only; at most 100; the first series item carries the version and
later ones inherit it; a refusal undoes all and puts `batch_item:<n>` in DETAIL; same idempotency keys replay.
- Programme (session) saves and the cancel batch are separate RPCs and stay separate. Say in the PR which parts of a
  save are still not atomic.
- The "Not saved: <part>" line must name what was not saved, refused part first. A refusal must map to the same words
  `commandErrorMessage` gives today.
- Check what happens when a series command in the batch changes the version of a date later in the same batch.
- Undo and the "N of M" counts must stay truthful.

## Bug 3: flyer lost on reload or back on the create screen
The picked file is held in memory only (`p3/new/CreateFlow.tsx`, `CreateStepsV2.tsx`, `sheetsD.tsx` `heldCover`,
`useCreateSave.ts`). The rest of the draft comes back and the photo is gone.
Keep the picked file with the draft (IndexedDB or equivalent) in ONE shared helper used by all three create screens.
- Remove it when the event is created with its cover uploaded, when the draft is thrown away or replaced, and on sign-out.
- One person's or one draft's flyer must never show on another's.
- Storage blocked or full: the screen works as today, never an error that stops creating.

## Situations to cover, each with a test or a line in the PR saying why it cannot happen
signed out; no signal (including reply lost after the server applied it); reload or back; second save / double tap;
account type (organiser, admin, non-owner refused); off or not loaded (workspace not yet re-read).

## Done
- A test for each bug that fails on current main and passes with the fix.
- `tsc`, lint and the organiser tests green; run the checks CI fails most before the last push.
- PR says in plain words what an organiser would notice.
