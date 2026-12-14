# Brief: ev-d r2 A fix, review 3175-r1
Brief-version: 1
Branch: claude/ev-d-r2a
Lane: normal, Sonnet.

Size: 2 files, 20 lines
Design: frozen spec `docs/briefs/ev-d-r2-spec/ev-d-scope-sheet.json` on branch brief/ev-d-r2a. Grep, do not read whole. Original brief: `docs/briefs/ev-d-r2-a.md` (same branch), its rules still apply.

## Goal
PR #3175 is on this branch. Commit these review fixes on top. CSS only, paths under src/modules/organiser/p3/v2/.
1. sessionSheet.css: `.chipsw { margin: 0 }` loses to the stronger rule at line 13 (`.ev2-sheet.ses-sheet .ev2-sheet-body .chipsw`), so 4px remains. Make the override win.
2. sessionSheet.css: `.ses-sheet .grp { gap: 0 }` ties with v2.css `gap: 8px`, and v2.css is imported later, so 8px remains. Use the `.ev2-sheet.ses-sheet .ev2-sheet-body` prefix the rest of the file uses (check every new rule in the block for the same problem).
3. sessionSheet.css: replace the fixed `height: 57px` with `min-height` only, so a row with a 44px invite button does not spill over the divider.
4. firstDate.css: `.fd-err + .fd-main` also changes the Repeats sheet error state. Scope to `.fd-input + .fd-err + .fd-main`.

## Done when
CI green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply. Never run `gh api`.

## Verified on real data
- Shapes surveyed: none needed (CSS only, no query or save change).
