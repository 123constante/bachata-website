Fix the red unit tests on the sign-up screen-check branch (PR #3476)

Brief-version: 1
Branch: claude/screen-check-onboarding
Size: 5 files, 150 lines
Model: opus (sign-up saves and drafts; a silent miss loses typed answers)
Design: approved screens, specs docs/design/signup-poster/spec/*.json on branch brief/signup-poster (git fetch origin brief/signup-poster, git show).

Inventory first: write INVENTORY.md (local, not committed) listing each failing test, its screen, states and cause (file:line), GAPs listed, before changing anything; report coverage (n of 18) in the handover.

## Why
CI on the branch is red: unit-shard 2/4 and 4/4, 18 failing tests at head 79d459ecf. Nothing can merge until they are green.

## What main lacks
- changes: the new screen-check work is not on main -- grep: PosterBackAgain

## Failing tests
- tests/client/onboardingPosterDrafts.test.tsx (most of them: "Unable to find an element by [data-testid=onboarding-...]" after a reload; one expects roles ['dancer','teacher'] and gets [])
- tests/client/onboardingPosterFrame.test.tsx (roles then name)
- tests/client/onboardingPosterListed.test.tsx (a reload on step 1 keeps the "Already listed?" box)

## What to build
1. Find the cause of each failure before changing anything. Likely two: the new "Welcome back" screen now shows after a mid-flow reload, and the step 1 test id onboarding-roles is gone with the new PosterRoles.
2. "Welcome back" after a reload is the approved design: keep it. Tests that reload should press "Carry on where I was" and then assert exactly what they asserted before (typed text, picked options, box). Keep or restore the test ids on the screens.
3. If a test shows that an answer, tick or typed text is really lost after "Carry on where I was" (or a save/offline/Back path), that is an app bug: fix the app, not the test. Never delete a test or loosen what it asserts. Typed input must never be lost.
4. Check the other reload paths too: bio resume with ?step=bio, return from the photo screen, a finished or signed-out user. "Welcome back" must not trap or show for them.

## Rules
- Never run `gh api`.
- Changes stay under src/modules/dancer-app/ and tests/client/. No DB change, no prod reads or writes, no new dependency. Switch-off behaviour must not change.
- Screen-check cases for the onboarding screens must still match as they did (scripts/screen-check.cases.mjs).

## Checks
npm run typecheck, npm run check:mojibake, npm run test:unit (all of it), every case in scripts/screen-check.cases.mjs.
Append to docs/handover/screen-check-onboarding.md: the cause of each failure, app bug or test-only, minutes spent, number of redos.
