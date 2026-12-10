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
