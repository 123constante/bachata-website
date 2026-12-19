# BRIEF: tiny-delta review of Website PR #3499 (r2)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/review-3499-r2 from main
Lane: normal, Fable. Read-only review; output is one doc.
Design: none (review)
Size: 1 file, 40 lines

## What main lacks
- adds: r2 review doc for PR #3499 -- grep: docs/review/3499-r2.md

## Files
docs/review/3499-r2.md

## What to build
r1 (docs/review/3499-r1.md on branch claude/review-3499-r1, head 80b380bbd6e7bed1b803878d0e188ad17e8f3791) was PASS WITH NITS. Since then ONE test-only commit 2a0d27c68f2bd1c7d665918d3b7574afe2c8439d changed src/pages/__tests__/AccountSliceB.test.tsx (2 lines: it now pins "plus your photo if your profile is public" instead of the removed switch sentence). Review only that delta: diff 80b380bb..2a0d27c68, run `npx vitest run src/pages/__tests__/AccountSliceB.test.tsx src/pages/__tests__/LegalPages.test.tsx` (npm ci --ignore-scripts first) and grep -rn "photo only if you switch" src tests. Also run all tests under src/pages and tell me whether any other test pins the old Privacy.tsx going sentence or the "Last updated 24 October 2026" line. Doc title line: `# Review PR #3499 r2, head 2a0d27c68f2bd1c7d665918d3b7574afe2c8439d`, headings `## Verdict: ...` and `## Hard-tier: ...` as in the ticket. Stop after the push; do not merge.

## Done
docs/review/3499-r2.md pushed on claude/review-3499-r2.
