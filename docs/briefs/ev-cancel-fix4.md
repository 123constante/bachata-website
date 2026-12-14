# PR #3189: cancelled date block sits 1 px high (flag organiserMatchEventPage)

Size: 1 files, 2 lines
Design: none new (the frozen `ev-c-cancelled-*` frames, branch `brief/ev-cancel-fixtures`).

Branch `claude/ev-cancel-fix` (PR open; keep it).

`src/modules/organiser/p3/v2/cancelSheets.css`, the `.cn1-area { ... }` rule: add `padding-top: 1px;`. Nothing else changes.

Why: screenshot diff shows "This date is cancelled." and the button under it 1 CSS px above the picture.

No test needed for this one CSS value. Never run `gh api`.
