# Review 3476-r1: screen check, sign-up onboarding cases (PR #3476)

Brief-version: 2

## What main lacks
- changes: review doc for PR 3476 -- grep: PosterRoles

## Files
docs/review/3476-r1.md

## Task
Independent review of website PR #3476, head 7f26c7ec762cf3eb6521e8a7988b19dc6cdb6279 (branch claude/screen-check-onboarding). It changes sign-up screens that save, so review it deep. Do not edit code, merge or approve.

1. Read the whole diff: git fetch origin claude/screen-check-onboarding; git diff origin/main...FETCH_HEAD. Name every changed file.
2. With flag dancerSignupPoster OFF nothing may change (OnboardingV3, PosterSteps, stepsV3, PhotoScreen, CSS). Check every changed line outside poster-only paths.
3. Flag on: typed answers, ticks and photo are never lost on a save error, reload, back or the Welcome back screen. Saves send the same payload as before. Try one path the tests do not cover.
4. Test edits (tests/client/onboardingPoster*) and scripts/screen-check.cases.mjs: no assertion or comparison weakened beyond what docs/handover/screen-check-onboarding.md states. The listed NEEDS OWNER differences are known, not findings.
5. Run the PR's own tests.
Every blocking finding carries proof: a current code line or a command you ran with its output.

## Output
docs/review/3476-r1.md on branch claude/review-3476-r1. First line: `# Review 3476-r1: screen check sign-up onboarding cases (PR #3476, head 7f26c7e)`. Exactly one verdict line: `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. Then `Reviewed head 7f26c7ec762cf3eb6521e8a7988b19dc6cdb6279.`
