# Organiser create screen: keep the picked flyer across a reload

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

## Situations to cover, each with a test or a line in the PR saying why it cannot happen
signed out; no signal (including reply lost after the server applied it); reload or back; second save / double tap;
account type (organiser, admin, non-owner refused); off or not loaded.

## Done
- A test for the bug that fails on current main and passes with the fix.
- `tsc`, lint and the organiser tests green; run the checks CI fails most before the last push.
- PR says in plain words what an organiser would notice.
