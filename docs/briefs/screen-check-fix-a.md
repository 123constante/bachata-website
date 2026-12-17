Screen check fixes A: question and photo screens

Brief-version: 2
Branch: claude/screen-check-fix-a
Size: 5 files, ~400 lines
Model: sonnet (screen CSS and test cases; the screen check fails loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and .../journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Built screens differ from the approved mockup. Sign-up release waits until scripts/screen-check.mjs passes. Switch dancerSignupPoster is off; keep every change behind it (flag-off screens must not change).

## Inventory first
Before building, write INVENTORY.md listing every state and element of your cases (spec file:line cited, current app file:line, GAPs listed), end with a coverage count, put that count in the PR body, keep the file out of the commit.

## What main lacks
- extends: main has no screen-check case for most of these states -- grep: screen-check

## What to build
Cases, in scripts/screen-check.cases.mjs (same export shape as scripts/screen-check.cases.mjs; how-to docs/screen-check.md): Name, City, Photo-compulsory, Crop-photo, Offline, Photo-not-saved (already exist), plus Photo-added, Photo-refused, Camera-off, Roles-once, Lead, Styles, Years, Partner-question, Partner-sheet, No-city-match, Bio, Done, Save-failed, Loading, Back-again.
Known differences on the six existing cases (docs/handover/screen-check-s1.md, "Run output"); fix them in the app:
- content column 350 wide, spec 354; grey text rgb(107,98,87), spec rgb(107,100,91); main button margin 8px top missing;
- photo circle: missing "Your photo" label, wrong size, position and background; crop slider and buttons off;
- Offline and Photo-not-saved: main button not pinned at y 756, extra header (back link and "8 of 9") the spec lacks, missing error line.
The back button "lineHeight normal vs 13.3333px" is a browser default: add one exception with that reason.
Then fix the app until: node scripts/screen-check.mjs scripts/screen-check.cases.mjs --spec <dir with the spec json> exits 0.

## Rules
- An exception needs a written reason and is only for browser defaults, fake-data text or an owner-pending choice. Never use one to hide something a person can see.
- A case you cannot stage or make match: leave it failing, say exactly why in the PR body. Never weaken the comparer.
- No prod reads or writes (all network stubbed). No DB change. No new dependency.
- Only the files below. If a fix needs another file, list it in the PR body and stop on that item.
- Push after each batch of cases (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.cases.mjs
2. src/modules/dancer-app/screens/onboarding/posterSignup.css
3. src/modules/dancer-app/screens/photo/posterPhoto.css
4. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
5. src/modules/dancer-app/screens/onboarding/PosterSteps.tsx

## Checks
tsc, npm run test:unit for touched areas (tests first for a behaviour fix), npm run lint, knip. PR body: paste the final screen-check output and "Verified on real data".
