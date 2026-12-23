# Teacher styles tick list: connect the approved drawing to real data (P469)

Brief-version: 2
Size: 10 files, 250 lines
Design: https://claude.ai/artifact/LNqHujwNSV8NQCeGEfdNRo (owner: "build this", 2026-12-23)
Work on branch `draw/teacher-styles` (already pushed, head 0a0848143). Do not create another branch. Open one PR to main from it.
Never run `gh api`. No switch (METHOD: ships without one; undo = revert the PR).

## What main lacks
- A teaching style tick list -- grep: StyleTicks
- One old-spelling tidy for style names -- grep: tidyStyles
- Pre-tick from the dancer profile -- grep: useSuggestedStyles

## Frozen screen files (do not edit)
`StyleTicks.tsx`, `inputs.tsx`, `RoleProfilePage.tsx`, `roleWizard.tsx` in `src/modules/areas/shared/`. They are the approved screens. If one of them truly cannot work with real data, stop and say why in the PR instead of rewriting it.

## Inventory first
Before coding, list in the PR body (as INVENTORY.md style coverage, "N of N") every place that offers, saves or groups a teaching style, and tick each as done or unchanged with a reason.

## Build
1. `useSuggestedStyles.ts`: read the caller's `my_dancer_edit_v1` `favorite_styles` (reuse the existing loose RPC and query pattern) and map with `stylesFromDancer`. `no_profile`, `area_closed`, any other error, or no styles = empty list, no error shown. Ticking before the read arrives must never show the "from your dancer profile" note or lose the tick.
2. `teachingStyles.ts`: ONE style list (name, group, old spellings), read by the teacher form, the P3 sign-up step and the public grouping. Add old spellings "Dominican" and "BrazilianZouk" (no space), any letter case.
3. `roleModel.ts` `diffPatch`: for `teaching_styles`, tidy BOTH the before and after values, so an untouched form sends nothing and names are tidied when the teacher saves. Unticking everything saves empty.
4. P3 sign-up (`personModel.ts`, `PersonFlow.tsx`): STY_FEW / STY_ALL offer the same names; apply `tidyStyles`; pre-tick from the dancer styles into the draft ONLY, never into `held`, otherwise Next saves nothing. Reuse the dancer read `heldFrom` already has. Keep the step's look.
5. Public grouping (`person-page/restore/DancerCards.tsx` `styleFamilies`): Urban, BachaZouk, ConRi, Bachatango show under Bachata. Update the test that locks Bachatango under Other dances. A stored bare "Bachata" stays as today.
6. Do not change: dancer and event style lists, admin, SQL.

## Files
- src/modules/areas/shared/useSuggestedStyles.ts (new)
- src/modules/areas/shared/teachingStyles.ts (new)
- src/modules/areas/shared/roleModel.ts
- src/modules/organiser/p3/onboarding/personModel.ts
- src/modules/organiser/p3/onboarding/PersonFlow.tsx
- src/modules/person-page/restore/DancerCards.tsx
- src/modules/person-page/__tests__/restoreDancerPage.test.tsx
- src/modules/areas/__tests__/areas.screens.test.tsx
- src/modules/areas/__tests__/areas.teacherStyles.test.tsx (new)

Note: files marked (new) are new to main; they already exist on your branch.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: existing sign-in gate; the hook makes no read without a user.
- No signal: dancer read fails = empty list, form works; failed save keeps every tick and the typed text.
- Reload or Back: unsaved ticks are dropped after the existing warning; pre-ticks alone give no warning.
- Second save: same list, no change; opening and saving nothing sends no command.
- Account type: teacher with no dancer profile = no pre-tick, no error; teacher with saved styles sees exactly those, no pre-tick.
- Off or not loaded: `my_dancer_edit_v1` answering `area_closed` or still loading = no pre-tick and no note.

## Done sentences (a test proves each)
1. No saved styles plus dancer styles: shown ticked with the note; nothing stored until Save.
2. Saved styles: exactly those ticked, no pre-tick.
3. Leaving untouched gives no warning; saving untouched sends nothing, also when the stored value is an old spelling such as "Traditional".
4. A stored "Traditional" shows as the ticked Dominican chip, once.
5. A typed name not on the list is kept and shown.
6. Every offered style saves, reloads and shows publicly in its group.
7. The sign-up step and the teacher page offer the same style names, and Next on the sign-up step saves the pre-ticks.
8. At 320 wide nothing spills sideways.

## Not yours
The one-off tidy of stored names in the database and the page-cache clear happen at release, by the planner.
