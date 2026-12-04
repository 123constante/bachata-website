# Inventory: home-stamp-alive

`stamped` (cards.tsx EventRow) = !cancelled && homeFestivalRows && stamp. Only then: row + link `items-start`, row gets `hm-row-stamped`. Otherwise `items-center` as before.

| # | State | Column | Alignment (cards.tsx / homeMap.css) | New behaviour |
|---|-------|--------|------------------------------------|---------------|
| 1 | button variant (mi set) | yes | row div + `<a>` `items-start` (EventRow); `.hm-stamp-col` 68px (homeMap.css:511) | text block top-aligned, dot ripples |
| 2 | div variant (mi null) | yes | same, column inside `<a>` | same, shared dot |
| 3 | cancelled | no | unchanged `items-center` | none |
| 4 | stamp false | no | unchanged | none |
| 5 | flag off | no | unchanged | none |
| 6 | 2-line title | yes | top-aligned | title line 1 level with UPDATED |
| 7 | 1-line title | yes | top-aligned | same |
| 8 | 4-line text block | yes | top-aligned | same |
| 9 | 3-line text block | yes | top-aligned | same (no longer centred) |
| 10 | prefers-reduced-motion | yes | n/a | rings hidden, static dot |

Ancestors of the dot (.hm-stamp-label, .hm-stamp-rows, .hm-stamp-col, row `<a>`, .hm-look-row) set no overflow:hidden in homeMap.css; no change needed.

10 states, 10 covered
