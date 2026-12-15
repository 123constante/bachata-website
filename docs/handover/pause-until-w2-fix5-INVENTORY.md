# pause-until W2 fix5 INVENTORY (written before the build)

Sources: spec `back-on.json` (branch brief/pause-until-w2 was NOT fetchable from this session: `origin/brief/pause-until-w2` does not exist, so the values below are the ones quoted in BRIEF-pause-until-w2-fix5 and are **not independently re-read from the JSON**), frozen mockup v3. Code lines cite head 26ff674.

Panel rule today: eventStatus.css:53 (`radius 18px 18px 0 0`, padding 16, border 1px); base positioning v2.css:67 (`left:0; right:0; bottom:0`, box-sizing border-box), eventStatus.css:3 (`max-height:94%; overflow-y:auto`). Screen 390 wide. Content width = panel width - 2 (border) - 32 (padding).

| # | Element / state | Where | Mockup x / width | Live before | After fix5 |
|---|---|---|---|---|---|
| 1 | Panel (all states) | eventStatus.css:53 | x16, w358, h444.7 (default), r18 x4 | x0, w390, r18 18 0 0 | x16, w358, r18 x4, bottom 16 |
| 2 | Title / close word | EventStatusSheets.tsx:174 | x33, content 324 | content 356 | 324 |
| 3 | "When is it back?" h2 | :175 | x33 w324 | 356 | 324 |
| 4 | Quick tiles (1 week, 2 weeks, 1 month, Pick a date) | :177-181 | w158 | 174 | 158 |
| 5 | Not sure yet | :187 | w324 | 356 | 324 |
| 6 | Calendar card + grid (open state, taller) | PauseCalendar.tsx:26 | w324 | 356 | 324; panel scrolls inside max-height |
| 7 | Back-on box | :189 | w324 | 356 | 324 |
| 8 | Confirm (go) button | :196 | w324 | 356 | 324, never clipped at 390x844 / 360x640 |
| 9 | Back button + note | :197-198 | w324 | 356 | 324 |
| 10 | Busy (Pausing) | :178-196 | same as default | same | follows panel |
| 11 | Error / red card | :142-171 | w324 | 356 | 324 |
| 12 | No-signal toast | :142-171 | w324 | 356 | 324 |
| 13 | Blocked | :142-171 | w324 | 356 | 324 |
| 14 | Loading skeleton | loading state | card 324, tiles 158 | 356/174 | 324/158 |
| 15 | Scrim, close word, focus, scroll | eventStatus.css:52,55 | unchanged | | unchanged |

All widths derive from the one panel rule, so one CSS change covers #2-#14. Not measured in a browser yet: see handover for the 390x844 measurement.

## Coverage
Before: 1 of 15 match (#15 only). After (target): **15 of 15 elements match**, pending the browser re-measure in the handover.
