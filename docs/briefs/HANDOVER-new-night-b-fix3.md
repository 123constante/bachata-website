# Handover: new-night-b fix3 (PR 3065)

Done (branch `claude/new-night-b2`, flag `organiserMatchCreate` stays off):
- `useCreateSave.ts`: remembers the format the create / last landed sync sent, per series id (`noteServerFormat`, `heldFormat`). The early create reads the latest draft through a ref AFTER its city wait, so a type changed within 800 ms sends the current format.
- `sheetsNameDate.tsx`: "One event" locks on the format the SERVER holds (`recurring`), not on `draft.kind`. A row still `one_off` is not locked. "Done" re-checks the lock; a refused kind reverts to the old kind and the reason line shows.
- Plain Drafts list (`organiserMatchDrafts`, `plain`): class `r4me-plain` and `.p3-theme.p3-frame.r4-look:has(.r4me-plain) { background: #fff }`, `min-height: 100dvh`. No other view changes.
- Tests: `p3/new/__tests__/oneEventLock.test.tsx` (4 of 5 fail on the old code, all pass now). `src/modules/organiser/p3/new` + `p3/r4` suites: 2734 pass. tsc: 0 errors in touched files. check:mojibake clean.

Left / not verified:
- No 390x844 browser walk of the white Drafts list (the `:has` background reaching below the last row is by CSS reading only).
- PR body not updated from this worker (gh PR edit is not available here): owner should add the line "Plain Drafts list is white #FFFFFF" and run both check scripts.
- After a reload the held format is unknown, so the lock falls back to the draft's own kind (conservative).

## Fix 4 (PR 3065)

- `useCreateSave.ts`: a `recurring` format is noted BEFORE the send, in the early create and in Save's own create step (new `hasNotedFormat`). `sheetsNameDate.tsx` `locked()` now locks on a noted `recurring` even while `draft.created` is false; the `kind` fallback stays for a created row with nothing noted.
- Test (`oneEventLock.test.tsx`): weekly draft, create held pending, One event then Done, then resolve: kind stays weekly, reason shows, no `one_off` sent. It failed on the unfixed code first.
- `r4EventsMatch.css`: removed `min-height: 100dvh` from `.r4me.r4me-plain` (the `:has` rule paints the frame white).
- Not verified: no 390x844 browser walk.

## Fix 5 (PR 3065)

- `useCreateSave.ts`: `noteServerFormat` now returns an undo that puts the previous note back (or forgets it). Both create paths (early create, Save's create step) keep it and call it where `isRolledBack(e)` already undoes the keys. A lost reply (not rolled back) keeps the note.
- Tests (`oneEventLock.test.tsx`): early create refused P0001, and Save's create refused P0001 with the early switch off: One event stays enabled and commits `one_date`. Both failed on the unfixed code first.
- Not verified: no 390x844 browser walk.

## Fix 6 (PR 3065)

- `useCreateSave.ts` `syncFields`: the `recurring` note taken before the send keeps its undo. It is called when the stale read-back throws (nothing was sent) and when the send fails with `isRolledBack(e)` (server refusal, e.g. P0001 / `version_conflict`). A lost reply (offline, not rolled back) keeps the note.
- Other `noteServerFormat` calls before a send in `src/modules/organiser`: the early create and Save's create step (both already undone in fix 5), nothing else. The calls after a send (`syncFields` end, `sentFields`) are correct as they are.
- Tests (`oneEventLock.test.tsx`): refused sync leaves One event enabled; a read-back that throws before the send leaves it enabled; a lost reply keeps it locked. The first two failed on the unfixed code first.
- Not verified: no 390x844 browser walk.
