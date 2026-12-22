# BRIEF: PR 3560 fix round 1 (closed-invite link, poster split, handover)

Brief-version: 2
Design: no screen or layout changes.
Size: 5 files, about 60 lines
Repo: 123constante/bachata-website. Branch: claude/organiser-consent-routing
Fix-of: #3560
Never merge or approve. Never run `gh api`.

## What main lacks
- A closed invite never shows its held link -- grep: resendClosedDropsHeld

## What to do
0. Write INVENTORY.md first (append a "fix round 1" section to docs/handover/organiser-consent-routing-inventory.md): every field, state and option from the admin app, the current Website and the public page that this fix touches (the Resend outcomes), file:line cited, GAPs listed. End with a coverage count against it.
1. src/modules/organiser/p3/r4/useR4Jobs.ts startResend: when the newer Resend is refused and resendFailure(err).closed is true, drop the held older reply and let the normal error path run (CLOSED_COPY shown, waiting list re-read). Name it resendClosedDropsHeld. Add a test that fails without the fix: send 1 times out, send 2 started, reply 1 held, send 2 refused invite_closed.
2. Move the poster change out: restore src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx to origin/main and delete src/modules/dancer-app/screens/onboarding/__tests__/posterOrganiserFirst.test.tsx. It ships in its own PR (check dancer-area-isolation must pass here). Say so in the PR body and handover.
3. Correct the handover: AuthCallback's consent save DOES run on the emailed link while flags.dancerSignupPoster is on. Add under "Flag sweep": keep acceptTerms() running for every sign-in on that path, or emailed-link sign-ups that abandon Finish get no record. Add one line: a Resend that fails on the network may have reached the server, and the app cannot tell.
4. Run tests for touched areas, tsc, check-knip, npm run check:dancer-area-isolation.

## Files
src/modules/organiser/p3/r4/useR4Jobs.ts
src/modules/organiser/p3/r4/__tests__/r4ResendSuperseded.test.tsx
src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
src/modules/dancer-app/screens/onboarding/__tests__/posterOrganiserFirst.test.tsx
docs/handover/organiser-consent-routing.md
docs/handover/organiser-consent-routing-inventory.md
