# BRIEF: teacher onboarding switches: write the expiry dates next to the switches

Size: 4 files, 12 lines
Design: none (comments and one JSON entry) - no screen change
Lane: normal. Branch: claude/teacher-onboarding-expiry. Owner "build this" 2026-12-15; all four switches went on in prod 2026-12-15.

## Goal
Each switch carries its removal date, as the method requires (release + 7 days; +14 for sign-in).

## Build
1. `featureFlags.ts` (src/lib): on the `teacherOtherCities` entry add to its comment: `Remove by 2026-12-22.` Do not change any value.
2. `flag-expiry.json` (scripts): remove `"teacherOtherCities"` from `grandfathered` and add `"teacherOtherCities": "2026-12-22"` to `expires`. Keep valid JSON and sorted order.
3. `flag.ts` (src/modules/areas/teacherProfileCheck): the PROFILE_CHECK comment gets `Remove by 2026-12-29.` (sign-in flow: +14 days). The ROLE_SIGNUP line already says 2026-12-29: leave it.
4. `claimSignupFlag.ts` (src/modules/teacher-claim): add `Remove by 2026-12-29.` to its header comment.
5. Run the repo's flag-expiry check script if there is one, and the unit tests in those folders.

## Do not
Change any switch value, any behaviour, other switches, or Vercel env.

## Definition of done
Expiry check green; type check clean. Handover: one line in docs/handover/teacher-onboarding-expiry.md.
