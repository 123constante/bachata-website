# INVENTORY: years-dancing W1 (read from origin/main, 2026-12-16)

Slice: shared formatter + flag + guard. No screen changes in W1. This lists every reader, writer and printer of `dance_started_year` in `src` (the admin repo is not cloned here: admin readers of the column are NOT inventoried, see GAPs).

## Stored value (field)
- `src/modules/dancer-app/api/types.ts:55` `dance_started_year: number | null`; `:109` in the editable-field list.
- `src/modules/dancer-app/api/rpc.ts:137` reads it: number or null, no range check.
- `src/modules/dancer-app/api/fakeBackend.ts:106` range check 1950..current year -> `invalid_year`; `errors.ts:73,120` copy and mapping.
- `src/lib/saveMyDancerProfile.ts:107,114-124,175` write path (integer year; `danceStartedYearFromDateString`).
- `src/modules/profile/dancerPublicProfile.ts:24,229-231` public read: `String(currentYear - year)` for any number (no range filter, can print negative/huge).
- `src/pages/Dancers.tsx:29,66,78` maps value only. `src/modules/dancer-app/screens/me/model.ts:180,199,223,392` maps value only.

## Printers (each formats years itself) -- these are the guard allowlist
| file:line | rule today |
|---|---|
| `src/modules/profile/dancerPublicProfile.ts:231` | `currentYear - year` string |
| `src/modules/dancer-app/public-page/model.ts:363` | `${years} year(s)`, prints "0 years" |
| `src/modules/dancer-app/public-page/DancerPageM1.tsx:77,138` | `getFullYear() - exp.years`, "since N", plural |
| `src/modules/person-page/facts/index.ts:78` | `plural(years,'year') dancing`, hides 0 |
| `src/modules/person-page/template/model.ts:267` | teaching years (different fact, not dancing; not in guard) |
| `src/components/profile/DancerProfileGrid.tsx:24,100,195` | 'Under 1 year dancing', raw `N years dancing` |
| `src/components/profile/ExperiencePicker.tsx:30,160` | second formula `calculateDuration` |
| `src/modules/dancer-app/screens/onboarding/modelV3.ts:14` | label 'Under 1 year' (editor band) |
| `src/modules/person-page/restore/DancerCards.tsx:117` | raw `experience.years` |
Consumers of facts `yearsDancingLine`: hub/model.ts:106,113; worlds/dancer/model.ts:63; template/model.ts:228.

## Editors (W2+, untouched here)
- `EditScreen.tsx:353-354,459-467` band picker; tapping the current band sets null (clears).
- Onboarding: `OnboardingV3.tsx:131,334`, `optional.tsx:22`, `onboarding/model.ts:64-70`, `modelV3.ts:12-27`; bands `api/nextStep.ts:112-131` (stores now-0/1/4/8), V3 0/2/5/10/16.
- Organiser wizard `organiser/wizard/registry.tsx:47,136` typed year; `fieldRules.ts:175` `checkYear`.

## "Is it set?" readers
`profileProgress.ts:43` (`!== null`), `homeOptionB.tsx:207,322`, `goLiveKeys.ts:137`, `modelV3.ts:104` (`=== null`), `me/model.ts`.

## S3 (stored current year = unanswered)
grep over `src` (`=== new Date().getFullYear()`, `currentYear`, `thisYear`, `startedYear`) finds NO code that treats a stored current year as unanswered: every "is set" check is `!== null`/`=== null`. The note at `docs/handover/w1-s2-rolepages.md:16` describes the editor/save behaviour, not a reader. Nearest thing: `EditScreen.tsx:465` clears to null when the tapped band equals the current band. Nothing to change in W1 behind the flag.

## GAPs against the mockup spec
- Public printers disagree (0 shown vs hidden; "N years" vs "N years dancing"; "since N"): fixed by one formatter in W4, W1 only provides it.
- No range filter on read (junk/future/pre-1950 prints): `validStartYear` provides it.
- No ladder list component, no flag: flag added W1, component later waves.
- Admin readers of `dance_started_year`: admin repo not available to this worker. NOT inventoried.

Coverage: 9 printers + 4 editor entry points + 5 set-checkers + 1 write path listed; admin repo 0 of unknown.
