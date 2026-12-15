# S1-W1 (Website): "things left" screens read the server switch `organiser_new_rules`

All test updates are in this PR (none left for a follow-up). Switch (DB row) stays OFF; OFF = main's behaviour exactly.
PR not opened by the worker: this run may not use `gh` (porcelain refused, `gh api` forbidden by the dispatch). The text below is the PR body, ready to paste.

## What changed
- `statusQuery.ts`: new `readOnboardingStatus(args)` = `organiser_onboarding_status_v1` + `organiser_new_rules_on_v1`, asked together once per read; the answer rides on the status object as `new_rules: boolean`. Either call failing, or a non-boolean switch answer, fails the whole read (never guessed OFF or ON). `fetchOnboardingStatus` (all pages) uses it.
- `pageApi.ts:100` `status(id)` (one page, OnboardingFlow / Review) uses the same `readOnboardingStatus`.
- `graceModel.ts` `graceStatusFrom` and `pageModel.ts` `reviewStatusFrom`: with `new_rules === true`, the page's own `missing` only; false/absent: byte-identical to main.
- `complete` (point 3): kept as `r.complete`. Under ON the server's top-level `complete` = every page's ON list empty, so it can only be true when the shown page's list is empty too: `complete` and `left` cannot disagree on a number shown (a done page with another unfinished page reads complete=false, left=0, every screen 0; matrix row pins it).
- Tests: new `switchList.matrix.test.ts` (247 rows). Updated mocks (5 files) so the rpc mock answers `organiser_new_rules_on_v1` (false): `graceCount.matrix`, `gate.fixround` (2 mocks), `you.matrix`, `joinJourney`, and the e2e `tests/e2e/helpers/organiserFake.ts` (its default answer `[]` is not a boolean, which would fail every e2e status read). `pageModel.matrix`, `gate.matrix`, `gateRetry.matrix`, `JoinGetPaidNext` inject the status data or the fetcher and needed no change (green unchanged). No e2e spec file touched.

## Inventory
| # | Where a "things left" number/list is built or shown | Reads | Covered |
|---|---|---|---|
| 1 | `statusQuery.ts` `fetchOnboardingStatus` (all pages) | status + switch | yes |
| 2 | `pageApi.ts:100` `status(id)` (one page) | status + switch | yes |
| 3 | `graceModel.ts:50` `graceStatusFrom` (shared mapping) | `new_rules` | yes |
| 4 | `pageModel.ts:381` `reviewStatusFrom` (shared mapping) | `new_rules` | yes |
| 5 | Home banner `GraceBanner.tsx:36,66-67` | 1 -> 3 | yes |
| 6 | You row `YouScreen.tsx:105,121` -> `youRows.ts` `toFinish` | 1 -> 3 | yes |
| 7 | Page line "To finish" `organiser/page/index.tsx:30-32` | 1 -> 3 | yes |
| 8 | Gate sheet `GateSheet.tsx:30` -> `gateModel.ts:40-46` | 1 -> 3 | yes |
| 9 | Gate rule `gateRule.ts:55` (pass = any page `complete`, server-computed) | 1 | yes |
| 10 | Review `OnboardingFlow.tsx:154,165` -> `reviewCopy` | 2 -> 4 | yes |
| 11 | Join Done `JoinPage.tsx:186-188` (+ `joinCopy.ts:22-23` words) | 1 -> 3 | yes |
| 12 | Test mocks of `organiser_onboarding_status_v1`: 8 unit files, 26 e2e specs (all via OrganiserFake) | - | yes |

`thingsLeft` hits outside p3 onboarding (`areas/home/areaStatus.ts`, `dancer-app/api/nextStep.ts`, `organiser/events/LifecycleActions.tsx`, `goLiveModel.ts`, `homeJobs.ts`) count dancer-profile or event go-live gaps, not the onboarding status: out of scope.
covered 12 of 12, GAP 0

## Verified on real data
- Shapes surveyed: prod `stsdtacfauprzrdebmzg`, read-only SELECTs, counts only, switch read live = OFF (never flipped). (a) 76 owner/manager pairs, 26 people: `_onboarding_missing_v1` empty for 14 pairs OFF; 15 with a local copy of the function's ON branch (org_name + contact_confirm). (b) distinct OFF `organisers[].missing` codes after the server strip: contact_confirm, org_category, org_link, org_logo (no personal code; person codes are first_name, city, dance_role, photo, nationality, languages, instagram, teach_*, dj_*). (c) pairs with no page row: 2 pairs, 1 person (the status RPC JOINs organiser_profiles, so they never list). (d) 1 manager over 10 pages (49 pairs): matrix runs 47 pages; the count is a plain number. 1 pair is done under ON but has personal gaps: matrix row "ON, top-level complete false ... shown page done".
- Checks run: switchList matrix 247/247 green; against main's code 30 fail (every ON row with personal codes + the switch-read rows) and the OFF rows equal frozen copies of main's two mappings; `npx vitest run src/modules/organiser src/modules/admin-organisers` 558 files / 19573 tests green; `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake` clean; `npm run lint` 31/36 links green, the 5 red (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing, check:wallclock-brand) are pre-existing on main and name no file in this branch.
- NOT verified: no screen walk (logic only, OFF = unchanged; not walked); e2e suites not run locally; `npm run pre-ship` not run; the ON number on a real account (the switch stays OFF, never flipped); PR checks not seen (no PR opened by the worker); admin A1 (`org_city` under ON) not merged at survey time: the Website shows whatever codes the server lists.
