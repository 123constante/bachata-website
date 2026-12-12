# New night part B, fix 4 (PR #3065, branch claude/new-night-b2)

Branch already exists with an open PR. Do not open a new one.
Full review: `git fetch origin claude/review-3065-r2` then `git show FETCH_HEAD:docs/review/3065-r2.md`.

## Fix (High): Done during the early create's round trip commits One event to a `recurring` row

The early create notes its format only after the reply. While it is on the wire, `draft.created` is false
and the format map is empty, so `locked()` is false. One event goes through, and every later sync is refused
with `format_needs_collapse`.

- `useCreateSave.ts` `earlyCreate`: note a `recurring` format BEFORE the send, as `syncFields` already does.
- `locked()`: lock when the noted format is `recurring` even while `draft.created` is false. Keep the `kind`
  fallback only for a created row with nothing noted.
- Save's own create step (early switch off, or early create refused) notes it the same way.
- Test (`oneEventLock.test.tsx`): weekly draft, create RPC held pending. Tap One event, then Done, then resolve.
  The kind stays weekly, the reason line shows, and no command with format `one_off` is ever sent.
  Run the test on the unfixed code first: it must fail.

## Fix (Low)

`r4EventsMatch.css` (around line 62): remove `min-height: 100dvh` from `.r4me.r4me-plain`. The `:has(.r4me-plain)`
rule already paints the frame white.

## Limits

Max 5 files / 100 lines: useCreateSave.ts, sheetsNameDate.tsx (only if needed), oneEventLock.test.tsx,
r4EventsMatch.css, the existing handover doc (add a short "fix 4" section). No other changes.
