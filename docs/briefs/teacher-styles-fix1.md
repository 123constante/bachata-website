# Teacher styles: fix the P3 second visit saving dancer pre-ticks over saved styles (review r1, B1)

Brief-version: 2
Size: 2 files, 60 lines
Design: https://claude.ai/artifact/LNqHujwNSV8NQCeGEfdNRo (no screen change)
Fix-of: #3573
Work on branch `draw/teacher-styles` (head 065bf1ea29beb356c9ec2d0472102b49c637b96b). Do not create another branch, do not open a PR (PR 3573 is open).
Never run `gh api`. Do not edit `StyleTicks.tsx`, `inputs.tsx`, `RoleProfilePage.tsx` or `roleWizard.tsx`.

## What main lacks
- A P3 sign-up step that only pre-ticks from a fresh teacher read -- grep: suggestedStyles

## Fault (proved)
`PersonFlow.tsx` reads the teacher row under `['p3-ob','teacher',uid]`. That key is not in `PERSON_STALE_KEYS`, and the
teacher page never invalidates it. A later visit seeds the draft from the cached `teaching_styles: []`, adds the dancer
pre-ticks, and Continue saves them over the styles the teacher chose. Full text: docs/review/3573-r1.md on branch
claude/review-3573-r1.

## Build
1. In `src/modules/organiser/p3/onboarding/PersonFlow.tsx`, make the teacher read never serve an old cached row to the
   draft: every mount of the flow must seed from a row fetched after that mount (suggested: `gcTime: 0` on that query,
   or wait for `isFetchedAfterMount` behind the existing loading state). This must cover saves made inside P3 AND on the
   teacher page. The failed-read and retry states stay as today.
2. Test (new or in an existing P3 onboarding test file): one QueryClient with `staleTime: 60_000`, mount the flow twice.
   Dancer favourites `['Sensual']`, stored styles `[]`. First visit: change to `['Urban']` and Continue. Second visit:
   shows Urban, not the pre-tick, and Continue sends no styles change. Add the same for a row changed outside the flow
   between the two mounts. Both tests must fail without the fix.

## Six situations
- Signed out: n/a, unchanged gate.
- No signal: teacher read fails = existing read-fail screen, no seed from an old row.
- Reload or Back: fresh read before the draft is seeded.
- Second save: unchanged list sends nothing.
- Account type: n/a because the fix only changes when the teacher row is read; every account reads its own row as before.
- Off or not loaded: loading state until the fresh row arrives.

## Done sentences
1. A second visit never replaces saved styles with dancer pre-ticks.
2. All P3 onboarding tests and tsc pass.

## Files
src/modules/organiser/p3/onboarding/PersonFlow.tsx
src/modules/organiser/p3/onboarding/__tests__/personScreens.matrix.test.tsx
