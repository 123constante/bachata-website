# BRIEF: organiser sign-up consent, organiser+teacher landing, stale Resend link (P563, P488, P533)

Brief-version: 2
Design: no new screens or layout. One legal line, copied from src/pages/Auth.tsx (same words, links and text classes). Nothing else changes on screen.
Size: 6 files, about 120 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch: claude/organiser-consent-routing. Open one PR. Never merge or approve.
Never run `gh api` (it hangs on a permission prompt). Read this brief with git fetch and git show.

## What main lacks
- /start-organiser records terms consent -- grep: startOrganiserTerms
- Organiser ticked together with Teacher or DJ keeps the organiser landing -- grep: signupIntentOrganiser
- A Resend reply that a later Resend has replaced is not shown -- grep: resendSuperseded

## Problems
P563: a new account made on /start-organiser records no terms consent. acceptTerms (src/lib/termsConsent.ts) runs only from Auth.tsx and AuthCallback.tsx.
Required: the email step on /start-organiser shows the line "By continuing you accept our Terms and Privacy ..." as Auth.tsx does. After the email is proven on that step (typed code, or the emailed link returning to /start-organiser), call acceptTerms(). It never blocks the next step and never throws. A person who did not see the line gets no record. Name the marker startOrganiserTerms. Check both proof paths and say in the handover how the link path is covered.
P488: signupIntentLanding (src/lib/auth-otp-routing.ts) sends Organiser+Teacher to the teacher area. The owner chose organiser setup first. Required: when roles include organiser, return `todays`. Name the check signupIntentOrganiser. Trace both callers (AuthCallback.tsx, OnboardingV3.tsx) and confirm that `todays` is the organiser setup for this person; if it is not, fix that and test it.
P533: src/modules/organiser/p3/r4/useR4Jobs.ts startResend: after two timed-out Resends, the older reply can arrive first and show a link the newer send has replaced. Required: a reply older than the latest Resend STARTED for that invite is not shown while the newer one can still succeed. Name it resendSuperseded.

## What to build
0. Write INVENTORY.md first (docs/handover/organiser-consent-routing-inventory.md), BEFORE building: every field, state and option from the admin app, the current Website and the public page that these three fixes touch, file:line cited, GAPs listed. Include each entry path to /start-organiser and its proof paths, each caller of signupIntentLanding with the roles it can pass, each order of two Resend replies and errors. End the handover with a coverage count against it.
1. Fix the three, with tests that fail on main.
2. Run the tests for the touched areas, tsc, check-knip. Finish the handover (docs/handover/organiser-consent-routing.md) with Verified / Not verified.

FAILURE LIST (test each): consent save fails or times out (person still moves on); already accepted (no error); wrong code typed (no consent record); Organiser only; Organiser+DJ; Teacher only unchanged; newer Resend fails after older reply was held back (the person can still resend).

## Files
src/modules/organiser/self-signup/SelfSignupPage.tsx
src/lib/auth-otp-routing.ts
src/pages/AuthCallback.tsx
src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
src/modules/organiser/p3/r4/useR4Jobs.ts
docs/handover/organiser-consent-routing.md
docs/handover/organiser-consent-routing-inventory.md
