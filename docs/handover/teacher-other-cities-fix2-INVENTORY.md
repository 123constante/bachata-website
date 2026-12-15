# INVENTORY: teacher Other cities, fix2 (PR #3260)

Ticket dt_ab95ae5ff2ed. Re-review r2 at eb76503e07be: `teacherOtherCities` was a getter; tests that copy and restore `flags` threw TypeError.

## Flag shape in src/lib/featureFlags.ts
| Item | file:line | Shape |
|---|---|---|
| Other flags (122 entries, e.g. `dancerRestore`) | src/lib/featureFlags.ts:433 | plain property `name: import.meta.env.VITE_ENABLE_X === 'true',` |
| Getters before fix | src/lib/featureFlags.ts | one: `get teacherOtherCities()` at :436 (eb76503) |
| `teacherOtherCities` after fix | src/lib/featureFlags.ts:436 | plain property, same column style as neighbours |
| Reader | src/modules/teachers-directory/otherCities.ts:10 | `flags.teacherOtherCities` at call time (unchanged) |

## Tests that copy/restore flags
| File | file:line | Pattern |
|---|---|---|
| stripeStatusCardGuardsB | src/modules/organiser/p3/r4/__tests__/stripeStatusCardGuardsB.test.tsx:12-13 | `saved = { ...flags }`, `Object.assign(flags, saved)` |
| createStepsV2.matrix | src/modules/organiser/p3/new/__tests__/createStepsV2.matrix.test.tsx:32-37, 93-94 | mutable view of `flags`, single flag set + restore |

## New test flag setup
| Item | file:line |
|---|---|
| Mutable view + saved value | src/pages/__tests__/TeachersOtherCities.test.tsx:65-69 |
| On in beforeEach | :91 |
| Restore in afterEach | :93 |
| Off per test (3 tests) | :97, :188, :240 (replaces `vi.stubEnv`) |

## Try again
| Item | file:line |
|---|---|
| Other-cities error Try again: `font-semibold` removed, stays underlined | src/pages/Teachers.tsx:353 |

## GAP
- None in code. PR body not pasted from this run (no gh allowed); text is in `docs/handover/teacher-other-cities-fix2.md`.

Coverage: 4 of 4 brief items covered in code (flag shape, test setup, three files pass, Try again style); item 5 (PR body) handed over as text.
