# BRIEF: new organiser sign-up bugs (P540, P542, P543, P544)

Brief-version: 2
Design: no new screens or layout. Use existing components and classes. Copy changes only where named below.
Size: 5 files, about 150 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/organiser-signup-fixes. Open one PR. Never merge or approve.

## What main lacks
- Values given earlier in sign-up are prefilled on the "About you" step -- grep: signupPrefill
- "Email me a code" sends on the first tap -- grep: signupOneTap
- Done screen links go where their words say -- grep: signupDoneLinks

## Problems (prod walk 2026-12-22, /start-organiser, 390x844)
P540: "About you" asks first name and photo again, both empty, although given earlier in the same sign-up. Required: show the saved values, editable.
P542: "Email me a code" needs two taps before it sends. Find the root cause (SelfSignupPage, EmailCodeProof). Required: one tap sends once. Never sends twice.
P543: header says "Join organiser team" for a brand-new organiser (breadcrumb invite.redeem, shared with real invites: leave invites as they are). Use "List your events" on /start-organiser. "Step 2 of 2" appears after many screens: make the step label truthful, or remove it on screens where it is not.
P544: on the done screen "See my page" opens the organiser dashboard. Required: "See my page" opens the organiser's public page, and a second link in the same ghost style, "Go to organiser home", opens the organiser home.

## What to build
0. Write INVENTORY.md first (docs/handover/organiser-signup-fixes-inventory.md): every field, state and option from the admin app, the current Website and the public page that /start-organiser collects or shows, file:line cited, GAPs listed, plus root cause of P540 and P542. If a problem cannot be reproduced from code, say so and do not guess a fix. End the handover with a coverage count against it.
1. Fix the four, one test each that fails on main.
2. Run src/modules/organiser tests, tsc, check-knip. Finish the handover with Verified / Not verified.

FAILURE LIST (test each): no saved name or photo; person edits a prefilled value; code send fails (error shown, button tappable, typed email kept); double tap sends once; organiser with no public page yet.

## Files
src/modules/organiser/self-signup/SelfSignupPage.tsx
src/modules/organiser/shared/components/EmailCodeProof.tsx
src/lib/breadcrumbs/siteIa.ts
docs/handover/organiser-signup-fixes.md
docs/handover/organiser-signup-fixes-inventory.md
