Fix the red unit tests on the sign-up screen-check branch (PR #3476)

Brief-version: 2
Branch: claude/screen-check-onboarding
Lane: careful
Size: 5 files, 150 lines
Model: opus (sign-up saves and drafts; a silent miss loses typed answers)
Design: approved screens, specs docs/design/signup-poster/spec/*.json on branch brief/signup-poster (git fetch origin brief/signup-poster, git show).

Inventory first: write INVENTORY.md (local, not committed) listing each failing test, its screen, states and cause (file:line), GAPs listed, before changing anything; report coverage (n of 18) in the handover.

## Goal
CI on the branch is green (18 failing tests at head 79d459ecf) with no typed answer lost.

## What main lacks
- changes: the new screen-check work is not on main -- grep: PosterBackAgain

## Files
- tests/client/onboardingPosterDrafts.test.tsx
- tests/client/onboardingPosterFrame.test.tsx
- tests/client/onboardingPosterListed.test.tsx
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx

## What to build
1. Find the cause of each failure before changing anything. Likely two: the new "Welcome back" screen now shows after a mid-flow reload, and the step 1 test id onboarding-roles is gone with the new PosterRoles.
2. "Welcome back" after a reload is the approved design: keep it. Tests that reload press "Carry on where I was" and then assert exactly what they asserted before. Keep or restore the test ids.
3. If an answer, tick or typed text is really lost after "Carry on where I was" (or a save, offline or Back path), that is an app bug: fix the app, not the test. Never delete a test or loosen what it asserts.
4. Check the other reload paths: bio resume with ?step=bio, return from the photo screen, a finished or signed-out user. "Welcome back" must not show for them.

## Do NOT touch
Switch-off behaviour, database, prod data, dependencies, tickets screens. Never run `gh api`.

## Done when
npm run typecheck, npm run check:mojibake, npm run test:unit (all of it) pass and every case in scripts/screen-check.cases.mjs matches as before. Append to docs/handover/screen-check-onboarding.md: cause of each failure, app bug or test-only, minutes spent, redos.

## Verified on real data
- Shapes surveyed: none in prod (no prod reads); fake profiles per sign-up step.
