# BRIEF: menu sheet v2 fix round 2 (PR #2823, branch claude/menu-sheet-v2), flag stays OFF

Size: 2 files, 60 lines

Round-2 review PASSED with three non-blocking items. Fix them so the build is identical to the mockup (`~/.claude/plans/top-nav-v2-mockup.html` CSS lines 65-75). Same branch, same PR.

## Step 0: INVENTORY.md first
Add a row per item to `docs/review/INVENTORY-menu-sheet-v2.md` (file:line, before and after) and update the coverage count.

## Fixes (src/modules/home-polish/MenuSheetV2.tsx, its test)
1. `.msv2-h` (Explore heading, ~line 24): add `line-height:normal`. The mockup's `font:700 12px` shorthand resets line-height to normal; our longhands inherit the body's, so the heading renders taller.
2. `.msv2-row` (~line 26): add `line-height:normal` for the same reason (mockup line 70, `font:600 13px`), so labels and the 64px tile match.
3. Flag-gate test: mount `GlobalHeader` with `MenuSheet` and `MenuSheetV2` mocked, open the menu, and assert per flag row which one appears. All three on = V2; menuV2, navV2 or searchV5 off = old MenuSheet. Assert `preloadMenuSheet` follows the same gate.
4. CSS test: assert both rules contain `line-height:normal`.

## Rules
Do NOT turn the flag on. Do not touch MenuSheet.tsx or menuModel.ts. Files over 2 KB through scripts/safe-edit.py. Push early.
