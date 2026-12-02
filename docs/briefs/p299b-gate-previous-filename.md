# P299b: review-label-gate must check previous_filename

Size: 2 files, under 30 lines

## Why
`scripts/review-label-gate.mjs` decide() lets a bot review-branch PR pass when every file `filename` starts with `docs/review/`. A rename `src/x.ts` -> `docs/review/x.ts` shows only the new `filename`, so a moved source file passes. GitHub's PR files API gives `previous_filename` on renames.

## Do (branch `claude/p299b-gate-previous-filename`)
1. In `scripts/review-label-gate.mjs`, in the review-branch bypass `files.every(...)`: also require that when `f.previous_filename` is present (not undefined or null) it is a string starting with `docs/review/`. Anything else fails the bypass.
2. In `scripts/__tests__/review-label-gate.test.mjs` add tests: (a) rename with `previous_filename: 'src/x.ts'` and `filename: 'docs/review/x.md'` is NOT bypassed; (b) rename with both under docs/review/ passes; (c) non-string `previous_filename` fails.
3. No other files. Do not touch the workflow.

## Prove
- `node --test scripts/__tests__/review-label-gate.test.mjs` all green (or the repo's runner for that file).
- State that no browser walk applies (CI script only).

## Out of scope
Anything else.
