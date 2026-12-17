# Review 3475-r1: screen check, sign-in / ticket / Home cases (PR #3475)

Brief-version: 2

## What main lacks
- changes: review doc for PR 3475 -- grep: posterSigninIntro

## Files
docs/review/3475-r1.md

## Task
Independent review of website PR #3475, head 8a3b3b39bd908726d90ca54a07ee9b5228b83581 (branch claude/screen-check-auth-tickets). It changes src/pages/Auth.tsx (sign-in), so review it deep. Do not edit code, merge or approve.

1. Read the whole diff: git fetch origin claude/screen-check-auth-tickets; git diff origin/main...FETCH_HEAD. Name every changed file.
2. Auth.tsx and posterSigninIntro.ts: with flag dancerSignupPoster OFF nothing may change; sign-in, sign-up mode, returnTo handling and error paths must be unchanged apart from the heading and line. Try one returnTo input the tests do not use.
3. scripts/screen-check.*.cases.mjs: check no case change weakens a comparison (new exceptions, removed anchors) beyond what docs/handover/screen-check-auth-tickets.md states. The Terms-line differences are a known owner question, not a finding.
4. Run the PR's own tests.
Every blocking finding carries proof: a current code line or a command you ran with its output.

## Output
docs/review/3475-r1.md on branch claude/review-3475-r1. First line: `# Review 3475-r1: screen check sign-in and ticket cases (PR #3475, head 8a3b3b3)`. Exactly one verdict line: `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. Then `Reviewed head 8a3b3b39bd908726d90ca54a07ee9b5228b83581.`
