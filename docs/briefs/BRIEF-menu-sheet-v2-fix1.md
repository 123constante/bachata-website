# BRIEF: menu sheet v2 fix round 1 (PR #2823, branch claude/menu-sheet-v2), flag stays OFF

Size: 3 files, 120 lines

Independent review of #2823 returned FAIL. Fix exactly these, push to the SAME branch, same PR. Mockup stays the rule: `~/.claude/plans/top-nav-v2-mockup.html` CSS lines 65-75. Original brief: docs/briefs/BRIEF-menu-sheet-v2.md.

## Step 0: INVENTORY.md first
Open `docs/review/INVENTORY-menu-sheet-v2.md`, add a row per item below (file:line cited, state before and after), and end it with an updated coverage count "N of N inventory items built or deliberately dropped".

## Fixes (src/modules/home-polish/MenuSheetV2.tsx, its test)
1. Line ~114 `font:700 12px inherit` and line ~116 `font:600 13px inherit` are INVALID CSS (`inherit` cannot be the family in the `font` shorthand, the browser drops the declaration). Replace with longhands: `font-size:12px; font-weight:700; font-family:inherit` (Explore heading) and `font-size:13px; font-weight:600; font-family:inherit` (rows and tiles).
2. Line ~225: the `position:fixed` wrapper has no z-index, so it makes a stacking context at level 0 and the header (`z-[60]` in GlobalHeader.tsx:186) paints above the backdrop. Put `z-index:80` on the wrapper (as the old sheet's root does) so backdrop (80) and sheet (81) cover the whole viewport including the header.
3. Backdrop `cursor:default` becomes `cursor:pointer` (mockup line 65).
4. Escape on the backdrop button runs onClose twice (React onKeyDown plus the document listener). Make Escape call onClose once.

## Tests (add, vitest)
- A CSS assertion that reads the style text and fails on `inherit` inside a `font:` shorthand, and asserts the longhands above.
- Wrapper z-index is 80 and the backdrop covers above the header z-index.
- Focus trap: Tab on the last control wraps to first, Shift+Tab on first wraps to last; focus returns to the opener when the page did not change; body scroll lock set on open and restored on close; closes on route change.
- Replace the tautological flag-matrix test: render `GlobalHeader` (or export the selector from the header and test THAT) with mocked flags; any one of menuV2/navV2/searchV5 off mounts the OLD `MenuSheet`; all three on mounts V2. Remove the readFileSync string match.

## Rules
Do NOT turn the flag on. Do not touch MenuSheet.tsx or menuModel.ts. Files over 2 KB through scripts/safe-edit.py. Push early.
