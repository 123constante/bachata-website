# Brief: fix(dancer-app): a failed background refresh never wipes typed text (P741 B62)
Brief-version: 2
Branch: claude/hunt-w1-typed
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 10 files, 300 lines
Design: existing designs only (the existing error card)

## Goal
A form the person is typing in stays on screen when a background refresh fails.

## What main lacks
- Edit profile swaps to the error card on isError even though data is still held -- grep: failedRefreshKeepsForm

## Files
- src/modules/dancer-app/screens/me/ui.tsx
- src/modules/dancer-app/screens/options/OptionsScreen.tsx
- src/modules/dancer-app/screens/page/PageScreen.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingScreen.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- tests/client/failedRefreshKeepsForm.test.tsx (new)

## What to build
1. Read each file on current origin/main first. Write each test and see it fail on unfixed code.
2. Use src/lib/readState.ts (readStateOf, already on main) or the same rule: the error card shows only when there is no data. No new look, no new words. Scope is ONLY B62.
3. Where a failed read has no data, a field is never seeded and Save is never enabled from it.

### Bug
QueryGate (me/ui.tsx:66) returns the error card on q.isError without checking q.data. A focus refetch after 60s that fails sets isError with data kept, so EditForm unmounts and its useState draft is lost. OptionsScreen.tsx:37 does the same to FeedbackSheet; PageScreen.tsx:39, OnboardingScreen.tsx:126 and OnboardingV3.tsx:402 use the same swap. MeScreen shares QueryGate.

### Tests
Table over the form screens: successful read, type, fail a refetch, typed text still there. A first read that fails still shows the error card with a working Try again.

### What can go wrong (test each)
- Another account's data kept after an account swap: query keys carry the user id; test or prove it.
- Data that is null (confirmed none) must behave as today.

## Do NOT touch
supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because these screens are signed-in only and unchanged
- No signal: form and typed text stay; with no data, the error card
- Reload or Back: n/a because drafts are unchanged by this job
- Second save: n/a because no save path changes
- Account type: dancer accounts; no change for others
- Off or not loaded: first load and first failure as today

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
