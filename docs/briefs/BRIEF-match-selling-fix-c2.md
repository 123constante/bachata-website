# BRIEF match-selling fix C2 (rework of PR 3270, branch claude/match-selling-fix-c)

Size: 3 files, 200 lines

Flag `organiserMatchSelling` (off). All changes inside flag-on branches only. Flag-off output must stay identical. No price logic changes.

An independent review of PR 3270 (head e125a36c8) failed on three points. Fix them on the existing branch claude/match-selling-fix-c (PriceSheet.tsx, tickets-sheet.css / people.css, matchSellingPrice.test.tsx).

1. Date line. `PriceSheet.tsx` ~352 passes `shortDate={dateWords}` which gives "Friday 18 December". The spec wants "Fri 18 Dec" (15px, w700). Add a short formatter (weekday short, day, month short, English, London date, no year) used only when the flag is on, and pass it as shortDate. Add a test that asserts the date text.
2. Loading frame. The matched chrome (classes `pm-sheet tk-sheet`, closeWord "Close", no grab handle, no round x) applies only when `state === 'tickets'` (PriceSheet.tsx ~232 and ~269). While `state === 'loading'` the old chrome flashes. With the flag on, apply the matched chrome in the loading state too (same title and Close, body empty or the existing loading text). Door, link, noStripe and noTickets states: apply the matched chrome too when the flag is on, keeping their existing bodies. Add a test that renders the loading state with the flag on and expects no grab handle and the Close word; flag-off still shows the old look.
3. Input value text: `.tk-sheet .fld` value text must be 12px w600 (spec input), border 1px rgb(185,173,162), radius 12, padding 12 (these last already match). Current rule `people.css:30` gives 15px for the sheet panel .fld; override for `.tk-sheet` only.

Spec files: `git show origin/brief/match-selling-price:docs/design/match-selling/tickets-date-SPEC.md` and `price-mockup-js-SPEC.md`. Read only the sheet part (from `div.scrim` / `div.sheet`), never the whole file.

Rules: edits to source files over 2 KB go through scripts/safe-edit.py. HTML entities in JSX, no raw unicode punctuation. Keep the diff small. Do not open the PR (it exists: #3270); push to the branch and write the handover to docs/handover/match-selling-fix-c.md (replace).
