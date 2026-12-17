Screen check fixes a, round 2: photo and question screens

Brief-version: 2
Fix-of: #3470
Branch: claude/screen-check-fix-a
Size: 4 files, ~300 lines
Model: sonnet (screen CSS and test cases; the screen check fails loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Owner: the built screens must match the approved mockup before sign-up is released, and "3 to 5 fix rounds is too many". Round 1 stopped partial. This round is a SMALL batch: finish every item listed, nothing else. The check that proves it: node scripts/screen-check.mjs <cases file> --spec <dir with spec json> (how-to docs/screen-check.md). Switch dancerSignupPoster is off; flag-off screens must not change.

Continue the open PR's branch (git merge origin/main first).

## What main lacks
- changes: Crop-photo, Offline, Photo-not-saved, City and Photo-compulsory differ from the spec -- grep: photo-signup

## What to build
Make these five cases match (exit 0): Crop-photo, Offline, Photo-not-saved, City, Photo-compulsory. Do NOT add the other 15 cases; a later batch does them.
- Crop-photo, Offline, Photo-not-saved: photo circle label "Your photo", its size, position and background; crop slider and buttons; main button pinned at y 756 and width 354; no extra header (back link, "8 of 9") where the spec has none; missing error line on Photo-not-saved; button line-height and margins. Run the screen check for the full list of differences.
- City button.q ("Not listed?"): built text is about 7px wider than the spec at 14px; find the cause (font weight, family, letter-spacing) and fix it.
- Photo-compulsory div.face: 6px top margin without shifting y (the spec's margins collapse, the flex column's do not).
- The round back arrow is the owner's choice: keep its exception.

## Rules
- Exception only for browser defaults, fake-data text or an owner choice, with a written reason. Never use one to hide something a person can see. Never weaken the comparer.
- A behaviour change gets a unit test first. No prod reads or writes. No DB change. No new dependency. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each case fixed (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.cases.mjs
2. src/modules/dancer-app/screens/onboarding/posterSignup.css
3. src/modules/dancer-app/screens/photo/posterPhoto.css
4. src/modules/dancer-app/screens/photo/PhotoScreen.tsx

## Checks
npm run typecheck, npm run test:unit for touched areas, knip. PR body: replace it with the final screen-check output, "Verified on real data" (fake data, what was not verified) and "Phone QA" (390x844 screen-check run).
