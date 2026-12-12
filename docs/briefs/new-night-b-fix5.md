# New night part B, fix 5 (PR #3065, branch claude/new-night-b2)

Branch already exists with an open PR. Do not open a new one.
Full review: `git fetch origin claude/review-3065-r3` then `git show FETCH_HEAD:docs/review/3065-r3.md`.

## Fix (Medium-High): a refused create wrongly locks One event

`useCreateSave.ts` now records `recurring` before the create is sent and never takes it back. When the server
refuses the create (`isRolledBack(e)`, for example P0001 `onboarding_incomplete` or a quota refusal), no row
exists, yet One event stays disabled.

- Keep the previous noted value before recording the format. In BOTH create catch paths, where
  `isRolledBack(e)` already calls `undoKeys` (around lines 467 and 533), put it back (or forget it).
- A lost reply (not rolled back) keeps the note, as now.
- Tests (`oneEventLock.test.tsx`): an early create refused with P0001 leaves One event enabled and commits
  `one_date`; the same for Save's create step with the early switch off. Run them on the unfixed code first:
  they must fail.

## Limits

Max 4 files / 80 lines: useCreateSave.ts, oneEventLock.test.tsx, the file holding the format map if a restore
helper is needed, the existing handover doc (short "fix 5" section). No other changes.

Verify: `npm run typecheck` 0 errors and `npx vitest run src/modules/organiser` passes.
