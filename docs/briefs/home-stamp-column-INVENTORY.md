# INVENTORY: home feed stamp column (homeFestivalRows)

All fields come from `MapEvent` (admin source: none). File refs are `src/modules/home-map/cards/cards.tsx` `LookRow` / `StampColumn` and `homeMap.css` `.hm-stamp-*`.

| # | State | Reads | Behaviour now | Test |
|---|-------|-------|---------------|------|
| 1 | flag off | freshness + mi | byte-identical: `FreshnessClock` + `LookDistance` in `.hm-look-mcol` | festivalRows "off: old stack" |
| 2 | flag on, stamp, mi number | freshnessDisplay, mi | sibling `<button>` after the `<a>`, 4 rows | "stamp + distance renders the 4-row column" |
| 3 | flag on, stamp, mi null | freshnessDisplay | non-button `div`, 3 rows, no arrow | "mi null renders 3 rows" |
| 4 | flag on, stamp false, mi number | mi | old `LookDistance` in the `<a>` | "no stamp shows old distance" |
| 5 | flag on, stamp false, mi null | none | nothing rendered (unchanged) | covered by 4's branch (no column) |
| 6 | cancelled | is_cancelled | pill, no column | "cancelled pill replaces the stamp" |
| 7 | relativeShort "just now" | created/updated | "ago" row is an empty spacer, still 4 rows | "just now leaves the ago row empty" |
| 8 | relativeShort null | iso | value/ago rows empty spacers; label + distance stay | GAP: no test (cannot occur for a stamped row) |
| 9 | nearMe on | flags.nearMe | `~` prefix in both views | "nearMe adds the ~ prefix" |
| 10 | dist mode off/on | localStorage `home_stamp_distance` | tap swaps all cards, aria-pressed flips, never selects/navigates | "tap swaps every card" |
| 11 | storage stored "1" / throwing | localStorage | read on first use; throw = in-memory only | "stored choice is read; throwing localStorage" |

11 states, 10 covered by a test (1 GAP: #8, unreachable for stamped rows).
