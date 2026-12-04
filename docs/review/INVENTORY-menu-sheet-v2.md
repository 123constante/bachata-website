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
