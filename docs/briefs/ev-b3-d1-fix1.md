# ev-b3 D1 fix1: move a date (PR #3153)

Size: 4 files, about 90 lines
Design: keep the frozen move-date mockup; no new layout.

Branch `claude/ev-b3-d1` (continue from its head 288583ae; merge origin/main first).
Full review: `git fetch origin claude/review-3153-r1` then `git show FETCH_HEAD:docs/review/3153-r1.md`.

Files: `src/modules/organiser/p3/v2/NightDate.tsx`, `MoveDateSheet.tsx`, `moveDate.css`, `__tests__/moveDate.test.tsx`.

## Inventory first
Before changing code write `docs/plans/INVENTORY.md` in your notes (PR body is enough): every field, state and option of move-date in the admin app, the current Website and the public page, file:line cited, GAPs listed. End with a coverage count.

## Fix
1. BLOCKER: Undo can move the wrong night. The done box keeps only `from`; Undo uses whatever date is on screen now. Store the moved date's id in the done box and use that id (and the version from the move reply) for Undo. When the night shown is a different one, do not show the done box. After a move keep the page on the moved night if that needs no other file; otherwise name it in the PR body. Add a test: move, change the night shown, Undo never sends a command for the new night.
2. BLOCKER: knip is red: `dayWords` is exported and unused. Drop the export.
3. BLOCKER: "Your other Fridays stay." is hard-coded. Use the event's weekday (London), e.g. "Your other Tuesdays stay.". Test a non-Friday series.
4. Mockup: the people line ends with a full stop ("... 8 with tickets."); update the tests.
5. Mockup: done box margin is `0 0 12px` (no top margin).
6. One-off: Escape on the confirm step closes only the confirm step, not the date sheet underneath, if fixable inside these files.
7. Remove the `forget` call that does nothing.

## Rules
- Flag off: no change.
- New tests must fail on the old code.
- Write non-ASCII punctuation as entities or \u escapes, never raw.
- PR body: state that on a one-off the confirm step cannot show a count and says "People are on this date".
