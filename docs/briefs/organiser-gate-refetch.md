# Brief: Organiser gate: refetch before Finish (P511)
Brief-version: 2
Branch: claude/organiser-gate-refetch
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, 60 lines
Design: none (no screen changes; behaviour only)

## Goal
Follow-up to merged PR 3500. When the server returns profile_incomplete but the page thinks the dancer profile is complete (stale cache), FinishFirst (src/modules/organiser/self-signup/SelfSignupPage.tsx ~line 64) navigates to /finish-profile without refreshing the profile-completion query; /finish-profile then shows "done" + Continue and the person loops back to a refused who step. Fix the loop.

## What main lacks
- refetch of profile completion before FinishFirst navigates -- grep: refetchedOnce

## Files
- src/modules/organiser/self-signup/SelfSignupPage.tsx
- src/modules/organiser/self-signup/__tests__/selfSignup.test.tsx
- src/modules/organiser/self-signup/startOrganiserGate.ts

## What to build
1. In FinishFirst, before navigating to finishProfileHref(START_ORGANISER_PATH), refetch/invalidate the profile-completion query (useProfileCompletion) so /finish-profile sees the real state. Typed input must not be lost; never show the loading skeleton during the refetch (data stays).
2. If after refetch the page now says the profile is incomplete, the existing DancerProfileGate sends them to Finish; if it still says complete while the server refused, show the existing refusal screen again (no infinite redirect): FinishFirst refetches at most once per refusal (name the guard refetchedOnce).
3. Fix the vacuous double-tap test in selfSignup.test.tsx ("double tap ... sends one save"): the second click must hit a live button (fire both clicks synchronously before the step changes, or re-query) and the test must FAIL if the inFlight guard is removed (prove by temporarily removing it).
4. Clear the module-level sentToFinish flag in startOrganiserGate.ts on sign-out (or key it by user id) so a second person on the same tab never sees "Step 2 of 2".
5. Tests: stale-completion refusal refetches once then shows refusal; sign-out clears the flag.

## Do NOT touch
supabase/**, migrations, workflows, scripts/**, .env*, calendar files, src/components/ui/dialog.tsx, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) (no screen change: say not applicable with reason); tests green; last commit subject ends with the [worker-done ...] marker.
