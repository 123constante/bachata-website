# Fix round 2: dancer-fix-edit-save (PR website#2854, flag VITE_ENABLE_DANCER_EDIT_FINISH, off)

Branch `dancer-fix-edit-save` (already has the work; push your commits to it). Read this brief with `git fetch origin brief/dancer-fix-edit-save && git show FETCH_HEAD:docs/briefs/dancer-fix-edit-save-r2.md`. Never run `gh api`.

The independent deep review FAILED on a red required check. Fix these, in order. Keep within the files already touched plus the move below.

Size: 5 files, 120 lines

## 1 (blocking) CI `dancer-area-isolation` red, 2 violations of rule (a)
- `src/lib/dancerEditFinishFlag.ts` sits outside `src/modules/dancer-app/`. Move it into the module next to `src/modules/dancer-app/screens/edit/achievementYearsFlag.ts` (same pattern), update all 4 importers (including `ProfileSwitcher.tsx` and `DancerAppShell.tsx`). If `scripts/dancer-area-isolation-allowlist.json` needs an entry for the ProfileSwitcher import, follow how `achievementYearsFlag` is handled; read that check first (`scripts/check-dancer-area-isolation*` or grep the workflow).
- `docs/briefs/HANDOVER-dancer-fix-edit-save.md` must not be in the PR. `git rm` it (put the handover text in the PR comment instead is NOT possible; just delete the file).

## 2 Run the check yourself
Run the isolation check script locally and the new test file `src/modules/dancer-app/screens/edit/__tests__/editFinish.test.tsx`; paste the pass line into your final commit body.

## 3 Low findings (fix, small)
- `saveBar.ts` ~line 417: with no keyboard (keyboard tab-through, or pinch-zoom where keyboard inset is forced to 0) the sticky bar can sit over a focused field in the bottom 68px. Add `scroll-padding-bottom` (68px) on the scroll container when the bar is sticky (only when the flag is on), or always evaluate `saveBarCoversField`.
- `editFinish.test.tsx`: add a switch-on test that asserts the save payload contains only the changed keys (`{ bio, display_name }` style: `expect(saves[0].args)` equals just those).
- Handover/PR wording: the 44px language rows are NOT new (main already had `min-h-[44px]`); do not claim it as a change.

## Flag off
Must stay unchanged from main.

## Done when
Commit message ends with `[worker-done dt_<your ticket>]`. Push to `dancer-fix-edit-save`. Max 5 files changed in this round besides the move.
