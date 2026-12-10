# BRIEF S1-W1 (Website): every "things left" screen reads the server switch `organiser_new_rules` and shows ONE shared list (page name, page city, contact number)

Brief-version: 2
Size: 5 files, 400 lines.
Branch: claude/organiser-s1-w1-switch-list (new, from main). Brief branch: brief/organiser-s1-w1-switch-list. Model: opus. Kind: ui (sign-in gate, saves: deep review). Size: 5 files, 400 lines. This is PR 1 of 3 Website PRs (W2 = Page name step + manager reason + No page yet; W3 = create flow + Status sheet). W2 and W3 are NOT in this brief.
READ THE BRIEF WITH `git fetch origin brief/organiser-s1-w1-switch-list && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s1-w1-switch-list.md`. NEVER run `gh api` (the Website repo makes it ask for permission and the session hangs forever).
Check first: `git log origin/main --oneline -8` and `git grep -n "organiser_new_rules" origin/main -- src` (must print nothing, else STOP). Admin slice A1 (adds `org_city` to the server list) may or may not be merged yet: this PR must work either way (the Website just shows what the server lists).

## What main lacks
- no Website code reads the server switch -- grep: organiser_new_rules_on_v1

## Why (owner clicks 2026-12-10: "go live with fewer fields"; "Website Review list MATCHES THE SERVER")
The server switch `organiser_new_rules` (DB row, global, read through `public.organiser_new_rules_on_v1()` which signed-in users may call) is OFF. When ON the server asks a page owner for only: page name, page city (after admin A1), contact number. The Website still merges the old PERSONAL list (`person.missing`: first name, city, how you dance, photo, nationality, languages, Instagram, teach/DJ questions) into every count, so it would show "To finish: 8 things left" while the server says "complete". The Website reads the switch 0 times today.

## Change (acts ONLY when the DB switch is ON; OFF = byte-identical behaviour to main; no Vite flag)
1. Read the switch. `organiser_onboarding_status_v1` is fetched TWO ways: `src/modules/organiser/p3/onboarding/statusQuery.ts` (all pages: Home banner, You tab, gate model) and `pageApi.ts:100` `status(id)` (one page, used by `OnboardingFlow.tsx:154` and Review). In BOTH, also call `rpc('organiser_new_rules_on_v1')` and put the answer on the status object as one new field (`new_rules: boolean`). If the switch call fails, the whole read fails (the screens already have a "That didn't load / Try again" state and the banner hides): never guess OFF or ON.
2. One shared mapping. `graceModel.ts` `graceStatusFrom` and `pageModel.ts` `reviewStatusFrom` (line ~381) both merge `person.missing` + `organisers[].missing` today. With `new_rules === true` they use ONLY the page's own `missing` (the server never puts personal codes there; PROVE this against the OFF output in the survey below). With false/absent they are byte-identical to main. Home banner, You row count, page line "To finish", the gate sheet (`gateModel.ts`, `gateRule.ts`) and Review all get their number and list from these two functions: check each caller by file:line and list them in the PR body. The same count must appear everywhere for the same page (Review, Home banner, You row, page line, gate sheet, and the Join "Done" screen `src/modules/admin-organisers/join/JoinPage.tsx:186-188` + `joinCopy.ts:22-23`): find how Join gets its number; if it reads the status object, it follows; if not, wire it to the same function.
3. Top-level `complete`: `GraceStatus.complete` reads `r.complete`. Check, from real shapes, what the server returns for `complete` under ON for a person with a page that is finished but with personal gaps; the screens must agree with `left`. If they can disagree, make `left`/`complete` come from the shared page list under ON and say so.
4. Labels: org_name has NO row in `REVIEW_ROWS` (pageModel.ts ~line 340). Do NOT add it here (W2 adds the "Page name" row and its step). `org_city` ("Page city") and `contact_confirm` ("Contact number") already have rows. With ON and a blank-name page, the old fallback "org name" still shows until W2; that is fine because the switch stays OFF until W2 is live.

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for every place a "things left" number or list is built or shown (list above, plus any you find by `git grep -n "onboardingLeft\|graceStatusFrom\|reviewStatusFrom\|onboardingMissing\|toFinish\|thingsLeft" origin/main -- src`), every mock of `organiser_onboarding_status_v1` in tests, and the real status shapes (read-only survey, below). End with `covered N of M, GAP K` and list each GAP.

## Real-data survey (read-only; `node ~/.claude/bin/prod-sql.mjs --read`; counts only, no personal data; paste under `## Verified on real data`)
(a) For every owner/manager pair on prod: number of pairs where `_onboarding_missing_v1(user, org)` is empty with the switch OFF (expected 14 pass) and with the switch ON (expected 15 by function). Use the function directly with a local copy of the ON logic only if you cannot flip anything: you must NEVER write to prod and NEVER flip the switch. (b) Prove `organisers[].missing` holds no personal codes under OFF: select distinct codes from the OFF output across all pairs. (c) pairs with no page row (expected 2 pairs, 1 user). (d) managers with more than 10 pages (the 47-page manager): the count must stay a number, no layout break.

## Tests (table-driven vitest; run the new tests against the unchanged code first and show they fail)
Rows: switch OFF / ON x person list empty / 8 personal codes x page list empty / [contact_confirm] / [org_city,contact_confirm] / [org_name,org_city,contact_confirm] x owner / manager / admin x one page / 47 pages x status read ok / switch read fails / status read fails. Assert for every screen that shows a count (Home banner, You row, page line, gate sheet, Review title, Join Done) the SAME number for the same page; OFF output equals main's output exactly (snapshot of main's results for the same inputs); a failed switch read never shows a wrong number (banner hidden, Review shows "That didn't load" and Try again); the switch is asked once per status read, not once per screen. Update, do not delete, the existing tests that mock `organiser_onboarding_status_v1` (list: `pageModel.matrix`, `graceCount.matrix`, `you.matrix` ~551-567, `gate.matrix`, `gate.fixround`, `gateRetry.matrix`, `joinJourney`, `JoinGetPaidNext`): their rpc mocks must now answer `organiser_new_rules_on_v1`. e2e specs are an explicit name list in `package.json`: only touch `walk-p3-golive` / `p3-gate-sheet` if a mock there breaks, and say so.

## Files
- src/modules/organiser/p3/onboarding/statusQuery.ts
- src/modules/organiser/p3/onboarding/pageApi.ts
- src/modules/organiser/p3/onboarding/graceModel.ts
- src/modules/organiser/p3/onboarding/pageModel.ts
- src/modules/organiser/p3/onboarding/__tests__/switchList.matrix.test.ts (new)
(tests that mock the status call are updated, not listed; count them in the PR body)

## Rules
Switch (DB row) stays OFF at merge. No Vite switch, no admin/DB change, no migration. Do not touch the density-excluded calendar files. ASCII only in JSX; entities for punctuation. Typed input is never lost on any error. `.md` edits are unguarded; source files over 2 KB go through `scripts/safe-edit.py`. Max 5 files / 400 lines: if the test updates push over, deliver the production change + the matrix test and say in the first line of the PR body which test updates are left for a follow-up.

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser src/modules/admin-organisers` green; `npm run lint` chain green (eslint tail informational). PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, no "TO FILL". No screen walk is needed for this PR (logic only, OFF = unchanged); say plainly that it was not walked.
