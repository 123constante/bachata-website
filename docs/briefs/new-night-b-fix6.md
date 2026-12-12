# New night part B, fix 6 (PR #3065, branch claude/new-night-b2)

Branch already exists with an open PR. Do not open a new one.
Full review: `git fetch origin claude/review-3065-r4` then `git show FETCH_HEAD:docs/review/3065-r4.md`.

## Fix (Medium): a refused fields sync wrongly locks One event

Same false lock as fix 5, through the fields sync (`useCreateSave.ts`, around line 267). The sync notes
`recurring` before it sends and never takes it back. If `reread()` throws before anything is sent, or the server
refuses the send (`isRolledBack(e)`, for example P0001 quota or `version_conflict`), the row is still one event,
yet One event stays disabled.

- Use the same undo as fix 5: keep the undo for the note, call it when the stale read-back throws and when the
  send fails with a server refusal.
- A lost reply (offline, not rolled back) keeps the note, as now.
- While there: check every other `noteServerFormat` call that runs BEFORE a send in this folder and give it the
  same undo, so no refused or unsent command can leave the lock. Name them in your report.
- Tests (`oneEventLock.test.tsx`): after a one-event create, a refused sync leaves One event enabled; a read-back
  that throws before the send leaves it enabled; a lost reply keeps it locked. Run the first two on the unfixed
  code first: they must fail.

## Limits

Max 4 files / 80 lines. No other changes. Short "fix 6" section in the existing handover doc.

Verify: `npm run typecheck` 0 errors and `npx vitest run src/modules/organiser` passes.
