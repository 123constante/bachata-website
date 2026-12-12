# Inventory: Home quiet rows, spacing fix (Look D)

Flag: `VITE_ENABLE_HOME_QUIET` (`home/homeQuiet.ts:2`). All paths under `src/modules/dancer-app/screens/`.
Change: CSS only (`nights/partyQuietRow.css:2` margin `14px 16px 0`; `home/rateQuiet.css` new last line `.rl:has(>.rq){margin-top:14px}`). No field or option added; admin app and public page do not show these rows.

| # | Row / state | Rendered at | Spacing affected |
|---|---|---|---|
| 1 | Rate row | `home/RateInvite.tsx:11-22` (`.rl > .rq`), mounted `home/poster/PosterHomePlain.tsx:210` | margin-top 14px (was 12px gap) |
| 2 | Chat, not joined (`state none`, "Meet dancers ...") | `nights/PartyQuietRow.tsx:43` title/line, section `:53`, join button `:77` | margin 14px 16px 0 |
| 3 | Chat, city pick (none + cityPick) | `PartyQuietRow.tsx:102-114` | same `.pq` margin |
| 4 | Chat, waiting (`state in`) | `PartyQuietRow.tsx:42`, pill `:81` | same |
| 5 | Chat, open | `PartyQuietRow.tsx:40`, button `:83` | same |
| 6 | Chat, join failed | `PartyQuietRow.tsx:58` (`pq-err`) | same |
| 7 | Chat, closed (`left`/`closed`) | `PartyQuietRow.tsx:41`, `:74` | same |
| 8 | Other-nights strip | `PartyQuietRow.tsx:87-99` (`pq-days`), toggle `:46` | inside `.pq`, inherits margin |

Mount point of the chat row: `nights/PartyWeekPicker.tsx:270` (quiet when `where==='home'`, `:89`).

GAPs: none for the spacing change. Not browser-checked here: whether the Home parent adds its own horizontal padding (the 16px is per brief).

Coverage: 8 of 8 states listed have a `file:line`; 0 GAPs.
