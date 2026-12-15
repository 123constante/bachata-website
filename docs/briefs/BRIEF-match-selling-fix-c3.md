# BRIEF match-selling fix C3 (second rework of PR 3270, branch claude/match-selling-fix-c)

Size: 2 files, 60 lines

Flag `organiserMatchSelling` (off). Flag-on branches only; flag-off output identical. No price logic changes. PR 3270 already exists; push to the branch.

Two review findings to fix:
1. Shared rule `people.css:32` `.ev2-sheet.pm-sheet .ev2-sheet-panel .flab + .fld { margin-top: -7px; }` makes the price input cover the bottom 7px of its label. The spec gap is 3px. Do NOT edit people.css. In `tickets-sheet.css` add a rule scoped to the matched tickets sheet only (selector must include `.tk-sheet` and have higher specificity than the people.css rule, for example `.ev2-sheet.pm-sheet.tk-sheet .ev2-sheet-panel .flab + .fld { margin-top: 3px; }`) so the gap between label and input is 3px.
2. `shortNightDate` in `PriceSheet.tsx` (~lines 88-95) uses toLocaleDateString en-GB, which prints "Sept" for September. The result must always be weekday short + day + 3-letter month, for example "Fri 18 Dec", "Fri 18 Sep". Use the existing `shortDay` helper if it already gives this form for an occurrence date; otherwise use a fixed array of 3-letter month names. Add a test that a September date reads "Sep" and not "Sept".

Spec: `git show origin/brief/match-selling-price:docs/design/match-selling/tickets-date-SPEC.md` (read the sheet part only).

Rules: source files over 2 KB are edited through scripts/safe-edit.py. HTML entities in JSX. Replace docs/handover/match-selling-fix-c.md with a short handover.
