# BRIEF: quick review of website PR #2938 (remove made-up rows from You're in, P372)

Brief-version: 2
Size: 1 files, 60 lines
Repo: bachata-website. Review only: change no code, do not merge or approve. Stop after the push.

PR head: `ce78ff944df7dcda16155e4d51658e90d4f6cb03` (base main).

## Why
The "You're in" screen showed hardcoded events, "12 near you" and area names as if real. The owner chose to remove them.
Look-only change, 2 files.

## Check
1. No made-up event, count or place is left on the You're in screen.
2. Nothing else imports `YOURE_IN_ROWS`, and no CSS, test or e2e spec still depends on the removed rows or their text.
3. The heading, sub line, bottom bar and the auto-advance timer are unchanged.
4. Without the rows the screen still lays out correctly (the bottom bar uses `marginTop: auto`): read neon.css.
5. Run `src/modules/dancer-app/screens/onboarding/__tests__/neonFlow.test.tsx`.

## Output
`docs/review/2938-r1.md` on branch `claude/review-2938-r1`, no PR. First lines exactly:

    # Review PR #2938 r1, head ce78ff944df7dcda16155e4d51658e90d4f6cb03

    head ce78ff944df7dcda16155e4d51658e90d4f6cb03

Then two headings, each on its own line: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`,
and `## Hard-tier: PASS` or `## Hard-tier: FAIL`. Then findings with file:line, blocking ones first (B1...), nits
(N1...), and what was not verified.

## What main lacks
Main still shows the four made-up rows. PR #2938 removes them.

## Files
- docs/review/2938-r1.md
