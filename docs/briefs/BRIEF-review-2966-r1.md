# BRIEF: review website PR #2966 r1 (organiser S2.3 New event start screen, switch organiserDraftV2 OFF)

Size: 1 file, 120 lines

Independent read-only DEEP review (routing: wrong screen means an organiser cannot start an event). Repo 123constante/bachata-website, PR #2966, branch claude/organiser-s2-3-start-screen, head 3f5838b7386559acb09164ddda97f0b6e393d7f1 (verify full sha; if moved, review the new head and say so; the head commit is empty of code, code head is c1571ae). No edits to the PR branch, no gh writes. Write docs/review/2966-r1.md on your review branch. First line exactly: `# Review PR #2966 r1, head <full 40-char sha>`, then `## Verdict: PASS|PASS WITH NITS|FAIL`, `## Hard-tier: PASS|FAIL`, and `Safe to merge: YES|NO`.

## Spec
Brief docs/briefs/BRIEF-organiser-s2-3-start-screen.md on branch brief/organiser-s2-3-start-screen (coverage count and Inventory table are in the PR body). Files: src/modules/organiser/p3/new/StartGate.tsx (new), CreateFlow.tsx, shared/organiserStatus.ts, create.css, __tests__/startGate.matrix.test.tsx (new). Known gap, accepted by the owner for now: KindTilesStep (flag organiserLookCreate ON, file CreateStepsV2.parts.tsx) has no "For <name>" note and no Back-to-picker; say if that breaks any journey.

## Check
1. Gate order in CreateFlow: loading card, error card, then the gate using the selected page, then old code. Trace every `at` (kind, page, form, none) x o (absent, valid, unknown, blocked) x pages (0, 1, 2+, all blocked) to the screen shown; find any combo that shows a dead end, a loop, or a form for a page that cannot take events.
2. Back from the kind step after a pick returns to the picker with no loop; the stored draft (DRAFT_STORE_KEY) is never cleared by the picker; typed input never lost.
3. Switch OFF: diff against main with the flag false: any behaviour change, any changed test id or word? Trace each new branch to its flag guard. organiserStatus old fields (newEventBlock etc.) unchanged for all states; every reader of createBlock still correct.
4. Words exact vs brief; WhatsApp link via dancerMessageUsUrl carries the organiser page name; no bare "page" word shown; `?at=page` redirect with switch ON has no dead route.
5. create.css: explicit px, values as in the brief, font-weight set last, scoped under the new wrappers, no leak to other screens (title colour fix #1d0a03).
6. Roles: the PR body says contributor and interim manager see screen 1; check against organiser_home_v1 / useOrganiserChoice that this is true and say if it is a wrong dead end for them.
7. Run `npx tsc -p tsconfig.app.json --noEmit` and `npx vitest run src/modules/organiser/p3/new src/modules/organiser/shared` if node_modules available (say if not). Would the matrix fail if the gate were removed (mutation by reading)?
8. Scope: 5 files, +373 -7; no admin/DB change; no dependency; ASCII-only JSX (entities); PR body has Verified, Not verified, Verified on real data, Phone QA with no "TO FILL".
Findings with file:line; blocking vs nits separate; each finding names the situation that breaks. End with a "Not reviewed" list.
