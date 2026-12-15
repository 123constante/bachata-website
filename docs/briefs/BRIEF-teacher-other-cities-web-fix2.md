# BRIEF: other-cities web fix2 (PR #3260, Website repo)

Branch: claude/teacher-other-cities-web (same branch, same PR #3260). Switch VITE_ENABLE_TEACHER_OTHER_CITIES stays OFF. Model: Opus.
Size: 2 files, 40 lines
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (frozen mockup, section A)

## Why
Independent re-review r2 of #3260 at head eb76503e07be: BLOCK, one defect. In src/lib/featureFlags.ts:436 the switch was added as a read-only getter (`get teacherOtherCities()`), unlike every other flag. Two existing test files copy all flags and restore them with `Object.assign(flags, saved)`: stripeStatusCardGuardsB.test.tsx:12-13 and createStepsV2.matrix.test.tsx:215,222. Writing to a getter-only property throws TypeError, so every test in both files fails.

## First: INVENTORY
Write docs/handover/teacher-other-cities-fix2-INVENTORY.md (INVENTORY.md style): the other flags in featureFlags.ts with their exact property shape (file:line), the two test files that copy/restore flags (file:line), and the new test's flag setup. List any GAP. End with a coverage count.

## Fix
1. featureFlags.ts: make it a plain property like the other flags: `teacherOtherCities: import.meta.env.VITE_ENABLE_TEACHER_OTHER_CITIES === 'true',` (match the exact style of the neighbouring flags).
2. The new TeachersOtherCities test: set the flag directly on the flags object (as other tests do) instead of vi.stubEnv; restore after each test.
3. Run these three files and make them pass: TeachersOtherCities.test.tsx, stripeStatusCardGuardsB.test.tsx, createStepsV2.matrix.test.tsx. Say in the PR body which ran.
4. Small nit while here: the "Try again" control is plain underlined text per mockup A, not bold.
5. Paste the handover's PR body text into PR #3260 (labels exact).
Nothing else changes. Switch OFF page stays identical.

## Failure list
flag off: no extra request, page identical; flag on: other-cities read ok / empty / error; flags object copy+restore works.

## Files
featureFlags.ts, TeachersOtherCities test, the Try-again style, handover.

## Done when
Push once to claude/teacher-other-cities-web. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
