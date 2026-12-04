# Menu sheet v2 inventory and handover

Built: `MenuSheetV2.tsx` (bottom sheet phone, side panel md+), mounted by `GlobalHeader.tsx` only when menuV2 && navV2 && searchV5.

Inventory (old MenuSheet.tsx -> v2):
1. Menu title bar + X (MenuSheet.tsx:104-126): dropped (brief).
2. Search bar (:179-187) and search view: dropped.
3. Account rows, signed out / signed in / organiser (:189-202): built via menuRows(), first row amber.
4. Browse rows x9 (:204-208): built as 3-col Explore grid, same order.
5. Chevrons, bobbing emojis: dropped.
6. Footer: Light theme, Instagram, WhatsApp, Rate us, Support us + support view (:210-222): dropped.
7. Auth resolving hides Sign in (:173): built.
8. Dialog/aria-modal, scroll lock, focus trap, Escape, focus return, route-change close: built.
9. 390px / 360px: grid is 3x1fr, no fixed widths; NOT walked in a browser.
10. GlobalHeader phone header: unchanged.

Coverage: 10 of 10 inventory items built or deliberately dropped.

Left: browser walk at 390x844 / 360 and md+ with VITE_ENABLE_MENU_V2=true on the preview; full pre-ship chain.
Note: eslint reports 3 pre-existing errors in GlobalHeader.tsx (set-state-in-effect), not from this change.
tsc run on branch head: 0 errors.

## Fix round 1 (brief BRIEF-menu-sheet-v2-fix1)
11. MenuSheetV2.tsx:114 `font:700 12px inherit` (invalid, dropped by browser) -> longhands size 12 / weight 700 / family inherit.
12. MenuSheetV2.tsx:116 `font:600 13px inherit` (invalid) -> longhands 13 / 600 / inherit.
13. MenuSheetV2.tsx:225 fixed wrapper had no z-index (header z-60 painted over backdrop) -> `zIndex:80` on wrapper.
14. Backdrop `cursor:default` -> `cursor:pointer` (mockup line 65).
15. Escape ran onClose twice (React onKeyDown + document listener) -> only the document listener closes.
16. Tests: CSS font assertion, z-index, focus trap/return/scroll lock/route close, real flag-matrix test via exported `menuV2On` (GlobalHeader.tsx:34).

Coverage: 16 of 16 inventory items built or deliberately dropped.

## Fix round 2 (brief BRIEF-menu-sheet-v2-fix2)
17. MenuSheetV2.tsx:24 `.msv2-h` had no line-height (inherited body's; mockup shorthand resets to normal) -> added `line-height:normal`.
18. MenuSheetV2.tsx:26 `.msv2-row` same -> added `line-height:normal`.
19. Test: GlobalHeader mounted with MenuSheet and MenuSheetV2 mocked; 4 flag rows assert which sheet opens and which module preloadMenuSheet imports.
20. Test: CSS assertion that both rules contain `line-height:normal`.

Coverage: 20 of 20 inventory items built or deliberately dropped.


tsc run on the round-2 commit: 0 errors in branch files. Not verified: browser walk on the preview (flag OFF; pixel match to mockup not walked).
