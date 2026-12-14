Branch: claude/review-3168-r3
Size: 1 file, 80 lines
Brief-version: 3
Design: none (review)

# Delta review of PR bachata-website#3168

Head to review: f4b8a1088 (branch claude/extra-date-s3c-web-b); write the full 40-hex sha from git rev-parse.
Round 2 reviewed 6e25d024b7c5fcbebf7b22d05e8a21c67d69b6ef, verdict BLOCK (R2-B1, N2): git show origin/claude/review-3168-r2:docs/review/3168-r2.md.

## What main lacks
- extends: the PR branch only: git diff 6e25d024b..f4b8a1088 (font-family rule in addDate.css, fix 3 in AddDateForm.tsx, shared/addDate.ts, one test file, handover)

## Check
- R2-B1 fixed: an untimed series session goes out with null times, and nothing else in the payload changed.
- A session with only ONE stored time is sent as stored and the server refuses it. Count such series sessions in prod (read-only SELECT on event_series_program_item_p5, counts only) and say whether it blocks.
- N2 mapping: matches the server's real error texts and does not catch price or time refusals.
- The CSS rule `.adf-fab, .adf, .adp-scrim` font-family wins over `.adp-scrim { font-family: inherit }` and breaks nothing else.
- Run the addDate tests. You cannot read CI; do not claim it.

## Files
docs/review/3168-r3.md

## Output
docs/review/3168-r3.md on branch claude/review-3168-r3, first line `# Review PR #3168 r3, head <full sha>`, headings `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, `## Hard-tier: PASS` or `## Hard-tier: FAIL`, `## Findings`, `## Verified`, `## Not verified`. Change no code. Never merge or approve.
