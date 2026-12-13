# ev-b3 D3 fix2 (website PR 3158, branch claude/ev-b3-d3): first date uses series.restart_from

Size: 4 files, 150 lines
Design: unchanged frames; only the save command and error words change.

## First: INVENTORY.md
In your scratchpad (not committed) list every state of the first-date sheet and Put it live button.

## Why
Review r2 BLOCKER: `occurrence.move_date` on a past date is refused for organisers, so the move can
never succeed. Server now has a new command (admin PR 3360, merged):
`{kind: 'series.restart_from', target: series id, payload: {"date": "YYYY-MM-DD"}}`
sent the same way the other `series.*` commands are sent (same envelope, `toast.run`, expected version).
It moves or drops all past dates itself in one transaction.

## Do
1. Send ONE `series.restart_from` step with the picked date. Delete `pastDateMoves` and its week-stepping.
2. Success line names the picked date.
3. Map server errors (message text contains the code) to plain words, shown in the sheet, sheet stays open,
   picked date kept:
   - `date_in_past` -> "Pick today or a later date."
   - `date_too_far` -> "That date is too far ahead. Pick an earlier one."
   - `date_not_on_rule` -> "Pick one of this event's usual days."
   - `series_has_sales` -> "This event already has bookings, so the first date cannot be changed."
   - `series_was_live` / `series_not_draft` -> "This event has been live, so the first date cannot be changed here."
   - anything else: the existing `commandErrorMessage` text.
4. r1 leftovers: FirstDateSheet shows no "Close" word (frame has none); `.fd-day` gets `padding: 6px`.
5. Merge origin/main first. Screen text stays as `\uXXXX` / entities for punctuation.
6. Tests: exact step sent; each error line; date kept after an error. Run the new tests against the old
   code first and say the result. Run `npx vitest run firstDate consistency.matrix`, `npx tsc --noEmit -p .`,
   `npx knip`.
