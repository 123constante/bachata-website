# Teacher styles: same fault on the full sign-up route /account/p3/start (review r2, B1b)

Brief-version: 2
Size: 4 files, 90 lines
Design: https://claude.ai/artifact/LNqHujwNSV8NQCeGEfdNRo (no screen change)
Fix-of: #3573
Work on branch `draw/teacher-styles` (head 8760a48d7cde15b0c5266e1d5988d2c64001e9bf). Do not create another branch, do not open a PR (PR 3573 is open).
Never run `gh api`. Do not edit `StyleTicks.tsx`, `inputs.tsx`, `RoleProfilePage.tsx` or `roleWizard.tsx`.

## What main lacks
- A full sign-up route that only pre-ticks from a fresh teacher read -- grep: isFetchedAfterMount

## Fault (proved)
`OnboardingFlow.tsx:164` reads `['p3-ob','teacher',uid]` from cache and `PERSON_STALE_KEYS` (`personApi.ts:84`) lacks
that key. After saving styles, a later visit (or a Review row that reopens the styles step in the same visit) seeds the
dancer pre-ticks and Continue saves them over the saved styles. Full text: docs/review/3573-r2.md on branch
claude/review-3573-r2.

## Build
1. Add `['p3-ob', 'teacher']` to `PERSON_STALE_KEYS`.
2. Give `OnboardingFlow` the same fresh read as `PersonFlow` (`refetchOnMount: 'always'`, hold the person stage on
   `isFetchedAfterMount` behind the existing loading state). Prefer one shared hook used by both flows.
3. A step reopened inside one visit (from Review) must also seed from the saved value, not the old row.
4. Typed input must survive: no new loading or error swap while the person is typing.
5. Tests on `OnboardingFlow` (QueryClient `staleTime: 60_000`, dancer favourites `['Sensual']`, stored `[]`):
   (a) two visits: change to `['Urban']`, Continue; second visit shows Urban and sends no styles change;
   (b) same inside one visit, reopening the styles step. Both must fail without the fix.

## Six situations
- Signed out: n/a, unchanged gate.
- No signal: teacher read fails = existing read-fail screen, no seed from an old row.
- Reload or Back: fresh read before the draft is seeded.
- Second save: unchanged list sends nothing.
- Account type: n/a because only the time the teacher row is read changes.
- Off or not loaded: loading state until the fresh row arrives.

## Done sentences
1. On neither P3 route does a later visit replace saved styles with dancer pre-ticks.
2. All P3 onboarding tests and tsc pass.

## Files
src/modules/organiser/p3/onboarding/OnboardingFlow.tsx
src/modules/organiser/p3/onboarding/PersonFlow.tsx
src/modules/organiser/p3/onboarding/personApi.ts
src/modules/organiser/p3/onboarding/__tests__/onboardingTeacherFresh.test.tsx
