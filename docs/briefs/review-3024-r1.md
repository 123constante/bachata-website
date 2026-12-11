# Brief: review PR #3024 (Organiser Review screen match, behind a switch, off), READ-ONLY, findings doc only

Repo 123constante/bachata-website. Review branch `claude/organiser-review-match` against `main`. You did not build it. You write ONE file on branch `claude/review-3024-r1`: `docs/review/3024-r1.md`. No source edits, no test additions, no DB write. Lane: normal.

## Read
`git fetch origin claude/organiser-review-match` then `git diff origin/main...FETCH_HEAD`. Five files: `src/lib/featureFlags.ts` (new flag organiserReviewMatch, env VITE_ENABLE_ORGANISER_REVIEW_MATCH), `src/modules/organiser/p3/onboarding/ObShell.tsx`, `OnboardingFlow.tsx`, `onboarding.css` (21 added lines), `__tests__/reviewMatch.flag.test.tsx`.

## Judge
1. With the flag OFF, is the rendered output and every CSS rule identical to main (no leak of new rules to other screens or other flags)? Check each new CSS selector is scoped so it only applies when the flag class is present.
2. With the flag ON, does the change touch only the Review / All done screen (title letter-spacing, back arrow, row chevron, footer hint line-height)? Any other onboarding screen affected?
3. Does the flag default to off, and does the test pin both states? Would the test fail if the scoping class were removed?
4. Accessibility: back button still has its label and tap size; chevron stays decorative. Anything else in the diff.

## Output
Doc starts with `# Review of PR #3024 at <40-char head sha of claude/organiser-review-match>` (the sha within the first 5 lines; the head must be 57b21cb2544dbb27dff4fcc4f048328ed6cbafaf). Then findings ranked most severe first: file:line, what is wrong, concrete failing input, CONFIRMED or PLAUSIBLE. Then, as exact lines at column 0, outside any code fence: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, and `## Hard-tier: PASS` only if no finding blocks merge (otherwise `## Hard-tier: FAIL`). Include the text `head 57b21cb2544dbb27dff4fcc4f048328ed6cbafaf` once. End with a "Not reviewed" list (pixel match is judged elsewhere). Zero findings is valid.

## Done =
Push `claude/review-3024-r1` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
