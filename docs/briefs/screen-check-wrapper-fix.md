Screen check: fix the two false greens in the wrapper stand-in (review 3474-r1 BLOCK)

Brief-version: 1
Branch: claude/screen-check-wrapper
Size: 2 files, ~40 lines
Model: sonnet (small script fix with tests)

## Why
PR #3474 is blocked. See docs/review/3474-r1.md on branch claude/review-3474-r1. Continue on the existing branch claude/screen-check-wrapper (do not recreate it, do not open a second PR).

## What main lacks
- changes: the stand-in can hide a real difference -- grep: standIn

## What to build (tests first: each new test must fail on the current branch code)
1. scripts/lib/screenCheckCompare.mjs: a wrapper may stand in only when the descendant has a transparent background and zero margin; otherwise pair as before, so an inner red background or 20px margin is still reported.
2. A used stand-in must not exempt other elements: a textless icon button inside the wrapper is still reported as an extra, exactly as on main.
3. tests/screenCheckCompare.test.ts: one test for each of the three cases (inner background, inner margin, extra icon button).

## Rules
No change under src/. Only the two files. Never weaken the comparer. Existing tests stay unchanged.

## Files
1. scripts/lib/screenCheckCompare.mjs
2. tests/screenCheckCompare.test.ts

## Checks
The comparer unit tests, `node scripts/screen-check.mjs --self-test`, npm run typecheck. Rerun both case files (in the background, no timeout wrapper) and update the "After" list in docs/handover/screen-check-wrapper.md.
