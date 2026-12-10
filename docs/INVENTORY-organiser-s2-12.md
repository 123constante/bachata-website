# INVENTORY: Organiser S2.12, 4-step create fixes (switch organiserDraftV2 stays OFF)

Source: brief `docs/briefs/BRIEF-organiser-s2-12-v2-create-steps-fixes.md`; review `docs/review/2979-r1.md` (branch `claude/review-2979-r1`), findings F1 to F4.

| # | Item | Where | Test |
|---|------|-------|------|
| 1 | F1: Back between steps keeps `sid` (top-bar Back link and the phone back through `navigate(backTo)` both use `stepUrl`) | `CreateStepsV2.tsx` `stepUrl` | Next, Back, reload: name kept, one create |
| 2 | F2: `landed()` sets `sid` on the link as it is when the reply arrives | `useCreateSave.ts` `landed` | 600 ms server delay, Next at 900 ms: stays on step 3, gains `sid` |
| 3 | F3: early-refused card + Try again on the 4-step screen (FormStep block, existing words) | `CreateStepsV2.tsx` under the failed card | refused: card shows, Try again resends and clears; offline: no-signal banner |
| 4 | F4a: `resume` reaches the save hook | test only | reload, change a field: an upsert, no second create; Save sends no create |
| 5 | F4b: landed-id rule | test only | stored created draft whose id differs from the link: blank form |
| 6 | Switch OFF unchanged | test only | Back link with switch OFF; nothing sent before Save |

Not in this job: N1 to N4; Forward from step 2 not moving (seen, not fixed); switch stays OFF.

Coverage: covered 6 of 6.

## Handover

- Done: F1, F2, F3, F4 and the switch-OFF test; code on 3e56c0e.
- PR: NOT opened (this run may not use gh). Open it from the branch with the body below.
- tsc run on 3e56c0e: 0 errors in branch files.
- Next: owner opens the PR, CI, a 390x844 walk with the switch ON on a preview, then switch-on decision.

### PR body

## Summary
S2.12: fixes F1 to F4 of review docs/review/2979-r1.md on the 4-step create. Switch organiserDraftV2 stays OFF.
- F1: Back between steps (top-bar link and phone back) keeps the current query, sid included (CreateStepsV2.tsx stepUrl).
- F2: landed() in useCreateSave.ts sets sid on the link as it is when the reply arrives, so Next tapped during the create stays on step 3.
- F3: the early-refused card, no-signal banner and Try again (FormStep block, existing words) show on the 4-step screen.
- F4: tests pin resume reaching the save hook and the landed-id rule.
- Seen, not fixed (out of scope): the Forward button from step 2 not moving. Nits N1 to N4 not touched.

## Verified on real data
- Shapes surveyed: none read; no read path or query changed (link building, a hook ref and a card already shown on FormStep). No Supabase query run.
- Checks run: npx vitest run src/modules/organiser/p3/new (26 files, 643 passed); new tests run on the unfixed code first (F1, F2, F3 x2 failed; F4 and switch-OFF passed); npx tsc -p tsconfig.app.json --noEmit on 3e56c0e2ed3f6f0ff4d719b6fc0d3628956ec7cd: 0 errors in branch files (24 repo-wide, pre-existing); npm run check:mojibake clean.
- NOT verified: production data shapes; PR checks on GitHub; preview deploy; /code-review skill round (self-review only).
## Phone QA
- Sizes checked: 390x844 not walked; the worker did not walk 390x844 (jsdom tests only).
- Walked: nothing in a browser; switch-ON flows covered by jsdom tests only.
- Not verified: any phone or browser walk; switch stays OFF so production users see no change.
