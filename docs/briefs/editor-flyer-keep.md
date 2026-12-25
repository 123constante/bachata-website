# Organiser create screen: keep the picked flyer across a reload

Brief-version: 2
Size: 7 files, 300 lines

## What main lacks
- changes: the picked flyer is held in memory only and lost on reload -- grep: heldCover
- changes: the typed create draft is not cleared on sign-out -- grep: p3-create-draft

## Files
src/modules/organiser/p3/new/sheetsD.tsx
src/modules/organiser/p3/new/NewNightPage.tsx
src/modules/organiser/p3/new/useCreateSave.ts
src/modules/organiser/p3/new/CreateFlow.tsx
src/lib/personScopedStorage.ts
one new shared helper and tests for the above

## Aim
A picked flyer survives a reload or Back on the create screen.
Logic only. No screen, layout or copy design change. No new switch. No database change (stop and report if one is needed).

## The bug (confirmed in code)
The picked file is held in memory only (`p3/new/sheetsD.tsx` `heldCover`; read by `NewNightPage.tsx`; uploaded by
`useCreateSave.ts`; also check `CreateFlow.tsx` and `CreateStepsV2.tsx`). The rest of the draft comes back and the photo is gone.

## What to build
Keep the picked file with the draft (IndexedDB or equivalent) in ONE shared helper used by all three create screens.
- Store it by user id and draft id. One person's or one draft's flyer must never show on another's.
- Delete it only after the cover upload lands (not when the event is created), and when the draft is thrown away or replaced.
- Keep it across an expired session. Clear it on a chosen sign-out. Drop orphans with no draft.
- The typed create draft (`p3-create-draft` and its `:early`, `:sent` keys) is not cleared on sign-out: add it to
  `src/lib/personScopedStorage.ts`.
- Storage blocked or full: the screen works as today, never an error that stops creating.

## Do NOT touch
`src/modules/organiser/p3/v2/**` (another worker is changing it), server, `supabase/**`, workflows, `.env*`.

## Also test
Created draft whose cover upload failed, then reload.

## Six situations
- Signed out: an expired session keeps the flyer; a chosen sign-out deletes it and the typed draft
- No signal: the flyer stays stored until the cover upload is confirmed, including a lost reply
- Reload or Back: the flyer comes back with the draft
- Second save: a retry or double tap uploads the same file once and never attaches it to another event
- Account type: stored by user id, so organiser and admin never see each other's flyer; server permissions unchanged
- Off or not loaded: if storage or the user id is not ready, the screen works as today

## Done
- A test for the bug that fails on current main and passes with the fix.
- `tsc`, lint and the organiser tests green; run the checks CI fails most before the last push.
- PR says in plain words what an organiser would notice.
