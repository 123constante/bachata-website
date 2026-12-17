Screen check slice 1 fix: close the false passes

Brief-version: 2
Branch: claude/screen-check-s1
Size: 4 files, 150 lines
Model: opus (this tool is the gate later workers must pass)
Design: no screen change.

## Why
Independent review of website#3463 says BLOCK: docs/review/3463-r1.md on branch claude/review-3463-r1 (read it with `git fetch` + `git show`). The comparer returns zero differences for screens that differ.

## Rules
Same branch, keep its commits. Nothing under src/ is edited. No prod reads or writes. No new dependency.

## Fix (all of them, one round)
1. B1 anchored elements (main button, photo circle) also compare text.
2. B2 a blank built button is reported as missing text, and font and colour are still checked.
3. B3 the "known text" test is exact, never substring: an extra line such as "Your photo could not be saved" is a difference.
4. B4 matching is one to one: a duplicated button or line is a difference.
5. S1 a textless non-input spec element (textarea, button.mini, span.qr) is compared by position and size, or reported; never silently skipped.
6. S2 content under an opacity:0 ancestor is not visible.
7. S3 on Windows the dev server starts; any start failure exits 2, never 1.
8. Add `screen-check-out/` to .gitignore.

Each of 1-6 gets a unit test that fails on the current code (run it first, say so in the handover).

## Checks
Unit tests, `npm run lint`, knip (no new unused export). Re-run the six cases against branch `claude/signup-poster-walk-g` and replace the run output in docs/handover/screen-check-s1.md; add there the coverage count (cases covered of spec cases). If a real difference appears that was hidden before, list it; fix nothing in the app. The final commit subject ends `[skip preview]`.

## What main lacks
- changes: exact text and one-to-one matching in the comparer -- grep: screen-check

## Files
scripts/lib/screenCheckCompare.mjs
scripts/screen-check.mjs
tests/screenCheckCompare.test.ts
.gitignore
