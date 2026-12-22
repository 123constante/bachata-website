# BRIEF: organiser tick ends at organiser setup on the sign-up finish screen (P488, second half)

Brief-version: 2
Design: no screen or layout changes.
Size: 2 files, about 70 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch: claude/organiser-first-poster. Open one PR. Never merge or approve. Never run `gh api`.

## What main lacks
- An Organiser tick ends at organiser setup on the poster finish screen -- grep: organiserFirst

## What to do
0. Write INVENTORY.md first (docs/handover/organiser-first-poster.md, inventory section): every field, state and option from the admin app, the current Website and the public page that decides where the finish screen's button goes, file:line cited, GAPs listed. End with a coverage count against it.
1. The change is already written and reviewed. Copy these two files from commit 47e78b211e02c39087a0ffcb5709667d8105a261 (git fetch origin claude/organiser-consent-routing; if the branch moved, fetch that commit by sha): src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx and src/modules/dancer-app/screens/onboarding/__tests__/posterOrganiserFirst.test.tsx. First check `git diff origin/main 47e78b211 -- <OnboardingV3.tsx>` holds only the organiserFirst change; if main has moved that file, apply only that change.
2. The PR must touch nothing else outside docs/, because check dancer-area-isolation forbids it.
3. Run the onboarding tests, tsc, check-knip, npm run check:dancer-area-isolation.

## Files
src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
src/modules/dancer-app/screens/onboarding/__tests__/posterOrganiserFirst.test.tsx
docs/handover/organiser-first-poster.md
