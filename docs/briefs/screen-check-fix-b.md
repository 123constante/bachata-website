Screen check fixes b, round 2: email code screens

Brief-version: 2
Fix-of: #3469
Branch: claude/screen-check-fix-b
Size: 3 files, ~120 lines
Model: sonnet (screen CSS and test cases; the screen check fails loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Owner: the built screens must match the approved mockup before sign-up is released, and "3 to 5 fix rounds is too many". Round 1 stopped partial. This round is a SMALL batch: finish every item listed, nothing else. The check that proves it: node scripts/screen-check.mjs <cases file> --spec <dir with spec json> (how-to docs/screen-check.md). Switch dancerSignupPoster is off; flag-off screens must not change.

Continue the open PR's branch (git merge origin/main first).

## What main lacks
- changes: Wrong-code differs from the spec and the unit test still expects the old 429 behaviour -- grep: MAX_WRONG_CODES

## What to build
1. src/pages/__tests__/AuthEmailFirst.test.tsx fails in CI ("429: wait text, button off until the email changes"). The approved mockup keeps "Send my code" live after the too-many-emails line, and the branch now does that. Update the test to the new poster behaviour. Flag-off behaviour must stay tested and unchanged.
2. Wrong-code: the mockup keeps "Sign me in" red with no hint line. Make the poster path match. The try count stays the live one (MAX_WRONG_CODES = 3; do not change it): record "4 tries left" as an exception with reason "live limit is 3 tries, mockup text is fake data". Locked, verifying and expired behaviour must not change.
Bad-link and Signed-out are NOT in this batch; leave them as they are.

## Rules
- Exception only for browser defaults, fake-data text or an owner choice, with a written reason. Never weaken the comparer.
- Sign-in code: tests first for any behaviour change. No prod reads or writes. No DB change. No new dependency. Only the files below.

## Files
1. src/pages/__tests__/AuthEmailFirst.test.tsx
2. src/components/MagicLinkConfirmation.tsx
3. scripts/screen-check.auth.cases.mjs

## Checks
npm run typecheck, npx vitest run src/pages src/components, knip. PR body: replace it with the final screen-check output, "Verified on real data" and "Phone QA".
