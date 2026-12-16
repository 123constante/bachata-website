# years-dancing W3 INVENTORY (written before the build)

Slice (W3a, dancer onboarding ONLY; organiser wizard split to W3c): onboarding steps use the one YearsLadder, behind `flags.yearsLadder` (OFF = unchanged).

| # | Surface (file:line on main) | Field / state / option today | Ladder-on change | GAP vs spec |
|---|---|---|---|---|
| 1 | `OnboardingV3.tsx:92` | state `band: YearBandV3 \| null` | add `year` (start year) state | none |
| 2 | `OnboardingV3.tsx:131` | resume `bandForYearV3(stored)` | `validStartYear(stored)`; junk stored = nothing selected | none |
| 3 | `OnboardingV3.tsx:327-334` | Continue guard `band === bandForYearV3(stored)` sends nothing; else `yearForBandV3` | `year === stored` sends nothing; else saves the year | none |
| 4 | `neon/NeonSteps.tsx:96-105` YearsNeon | 5 `YEAR_BANDS_V3` rows, `onboarding-years-<id>`, Foot disabled `!band`, reason "Pick one to continue." | `<YearsLadder>`; Foot disabled `year == null` | FIXED: YearsNeon passes `hideLabel` (no duplicate heading); ladder in its own `.yl-scroll` box; NeonFrame `bottom` prop (100) so Continue clears the app header at 390x844 |
| 5 | `stepsV3.tsx:100-114` YearsCardV3 | same 5 rows, Continue disabled `!band`, Reason | ladder; disabled `year == null` | YearsCardV3 is the non-Neon path; keeps the ladder's own label (single heading there) |
| 6 | `modelV3.ts:77` | `case 'years': d.band !== null` | `d.year` when present | none |
| 7 | `optional.tsx:9-30` YearsCard | `EXPERIENCE_BANDS` chips (0/1/4/8), Continue disabled `!band`, Skip, Reason | ladder; Skip unchanged; saves picked year | none |
| 8 | `model.ts:64-70` | `startedYearForBand` | untouched (flag-off path) | band tables retire in sweep PR |
| 9 (W3c, not in this PR) | `wizard/registry.tsx:136` | typed "Year you started" text step, `checkYear` 1950..now, `toValue` Number | `makeYearsLadderStep` (list, Continue, required/skip as the text step) | none |
| 10 (W3c, not in this PR) | `wizard/stepKinds.tsx` | no list-of-years kind | new `makeYearsLadderStep` | none |
| 11 | Readers of `dance_started_year` (admin app + site: `me/model.ts`, `goLiveKeys.ts:137`, `homeOptionB.tsx`) | "is it set?" only | unchanged | admin repo untouched |

Added: junk stored year (0/1949/2027) counts as answered on resume (`modelV3.ts:106` only checks null), Back shows nothing selected (row 2); failed save keeps the pick (row 3).

Coverage: 11 rows; 9 in this PR changed or confirmed unchanged by design, 2 deferred to W3c, 0 unresolved GAPs.
