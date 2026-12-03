# BRIEF: Inspector PR 2a review fixes (push onto existing PR website#2768)

Repo: Website. Branch: claude/inspector-pr2a (ALREADY EXISTS, open PR #2768: check it out, commit on top, push to it; do NOT open a new PR). No switch (test tooling).
Size: 2 files, 80 lines max.
Read this brief with `git fetch origin brief/inspector-pr2a-fix && git show FETCH_HEAD:docs/briefs/BRIEF-inspector-pr2a-fix.md`. NEVER run `gh api` (hangs in this repo).

## Why
Independent review of #2768 = FAIL. Every `note` row has sig `'note'`, so all notes on one path merge into one entry that keeps only the FIRST row's detail. A "3/3" note followed by a "1/3" note on the same path yields one cosmetic note: the typed-input-lost signal vanishes.

## Change
1. `scripts/inspect-report.mjs`:
   - In `keyOf`, for `rule === 'note'` add the detail to the key (`note|<detail>|path`), so different notes never merge.
   - Notes must still not be "confirmed"/"maybe" findings, but a note classified `blocks-sale` must be listed FIRST in `notes` (sort notes by impact rank) and `renderMarkdown` must also print a line `Typed input lost: <path>` right under "Top fix" when any blocks-sale note exists (keep "No confirmed finding" wording for `top`).
   - Mask email-like text in `detail` when printing (`/[^\s@]+@[^\s@]+\.[^\s@]+/g` -> `[email]`) in `line()`.
   - In `dedupe`, count distinct steps for `count` when rows have numeric `step` (same-step duplicates add 1 once); rows without step count each.
   - `parseRows`: a bad LAST line (cut-off write) is skipped with no throw; bad line in the middle still throws with line number.
2. `tests/client/inspectReport.test.ts`: add cases: 3/3 then 1/3 note on same path stay separate and the 1/3 sorts first and is blocks-sale; email in detail is masked in markdown; same-step duplicate rows count once; truncated last line skipped. Run the new tests against the UNFIXED script first (must fail) and say so in the PR comment.

## Do NOT touch
Everything else, including `tests/e2e/**`, configs, `src/`, workflows, `package.json`.

## Rules
Files over 2 KB via `scripts/safe-edit.py`. Run the unit test file, `npm run lint`, `npm run pre-ship`. Add a short comment on PR #2768 saying what changed (use `gh pr comment`). Do not merge.
