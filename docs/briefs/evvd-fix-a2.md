# evvd-fix-a2: review fix on PR #3216

Size: 1 file, 3 lines
Design: mockup wins: the Description title is centred in the gap between the X and "Publish change" (text centre at x about 165 of 390), not on the whole sheet.

Work on the existing branch `claude/evvd-fix-a` (PR #3216). Do not open a new PR.

## Change

`src/modules/organiser/p3/v2/aboutMatch.css`, rule `.am-head`: set `grid-template-columns: 64px 1fr auto` (the value on main). Keep `.am-head b { text-align: center; }`.

Change nothing else. If a test asserts the old column value, update it.
