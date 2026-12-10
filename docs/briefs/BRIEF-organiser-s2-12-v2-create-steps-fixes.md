# BRIEF: Organiser S2.12, fix the holes the S2.11 review found on the 4-step create (switch organiserDraftV2 stays OFF)

Size: 4 files, 200 lines.
Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. Put it in `docs/INVENTORY-organiser-s2-12.md`.

Repo: 123constante/bachata-website. Branch `claude/organiser-s2-12-v2-create-steps-fixes`, from `main` (S2.11 #2979 is merged there).

## Read first
The review of S2.11: branch `origin/claude/review-2979-r1`, file `docs/review/2979-r1.md`. Findings F1 to F4 are this job. Read its probes: each one is a test you can rebuild.

## Files
`src/modules/organiser/p3/new/CreateStepsV2.tsx`, `src/modules/organiser/p3/new/useCreateSave.ts`, a new test file next to `createStepsV2.early.test.tsx`, and the inventory doc. Nothing else. No migration. No admin change.

## Fix
1. F1. Back between steps keeps `sid` in the link. `stepUrl(n)` (the top-bar Back link and the phone back through `navigate(backTo)`) must build from the current query the way `goStep` does. Test: with the switch ON, type a name and a date at step 2, Next, Back, reload: the name is still there and there is exactly one create in total.
2. F2. `landed()` in `useCreateSave.ts` must set `sid` on the link as it is when the reply arrives, not on the link captured when the name was typed. Test: name typed, Next tapped before the create reply arrives (server delay 600 ms, Next at 900 ms): the link stays on step 3 and gains `sid`.
3. F3. Show the early-refused card and its Try again on the 4-step screen. Copy the block from FormStep in `CreateFlow.tsx` (lines about 360 to 368), existing words only, using `save.early` and `save.retryEarly`. Put it where it fits the 4-step screen without moving anything else. Test: early create refused, the card shows, Try again sends the create again and clears the card. Also a "no signal" case if FormStep shows one.
4. F4. Tests that pin `resume` reaching the save hook (after a reload a changed field is sent as an upsert and Save sends no second create) and the landed-id rule (a stored created draft whose id differs from the link starts blank). Run the new tests against the unfixed code first; the F1, F2 and F3 cases must fail there.

## Not in this job
Nits N1 to N4 of the review. The Forward button from step 2 not moving (note it in the PR body as seen, not fixed). The switch stays OFF.

## Rules
Typed input is never lost on any error. With the switch OFF nothing may change from main: say so with a test. Use HTML entities for punctuation in JSX. Run `npx vitest run src/modules/organiser/p3/new`, `npx tsc --noEmit -p .` and `npm run check:mojibake`. The PR body needs a Verified on real data section and a Phone QA section that says plainly the worker did not walk 390x844. Commit message ends with the done marker the dispatch gives you.
