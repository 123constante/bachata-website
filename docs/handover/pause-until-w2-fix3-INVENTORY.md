# pause-until W2 fix3 INVENTORY (written before the build)

Sources: spec `back-on.json` on branch brief/pause-until-w2 (docs/briefs/pause-until-app/spec/). The calendar month grid is not in the spec JSONs; its sizes stay as fix2 drew them (cannot match a spec value; listed as GAP).
Admin app event model and the public page are in other repos and were not readable here: GAP (not verified).

## Elements of the Pause sheet (Website, current code)
| # | Element | Where | Spec value | Status |
|---|---|---|---|---|
| 1 | Title "Pause <name>" 22/700 | EventStatusSheets.tsx:200 (PU title) | h1 22px 700 #f1ecf5 | match |
| 2 | "When is it back?" 16/700 | EventStatusSheets.tsx:198 .pu-h2 | 16px 700 | match |
| 3 | Quick tiles 158x55, 15px, #272030, 1px #493e57, r12, pad 8/12 | eventStatus.css:59-60 | same | match |
| 4 | Tile sub date 13px #ada2b9 | eventStatus.css:66 | same | match |
| 5 | Pick a date tile | EventStatusSheets.tsx:207 | selected once a date chosen (S3) | fixed |
| 6 | Not sure yet 324x48, 15px #ada2b9, card | EventStatusSheets.tsx:209, css:63 | same; selected #3B2415 | fixed (S2/S3) |
| 7 | Back-on box text | EventStatusSheets.tsx:212 | 14px white (S1) | fixed |
| 8 | Go button 15/800 #1b1208 on #fb8a3c | css:64 | same | match |
| 9 | Back button 324x48 | EventStatusSheets.tsx:222 | same | match |
| 10 | Note 13px #ada2b9 | EventStatusSheets.tsx:223 | same | match |
| 11 | Selected state bg | css:62 | #3B2415 (S3) | fixed |
| 12 | Calendar inside the picker (S4) | EventStatusSheets.tsx:170 was separate screen | inline under the tiles | fixed |
| 13 | Weekday labels / day-cell radius | css:83-84 | 13px #ada2b9 / r10 (not in spec JSON) | GAP, unchanged |
| 14 | Saving keeps picker + chosen date (S5) | EventStatusSheets.tsx:187 was skeleton | picker stays, disabled | fixed |
| 15 | B1 real nights only | PauseCalendar.tsx:35, EventStatusSheets.tsx:174 | only the event weekday in tomorrow..today+365 | fixed |

Out of scope: toast "Paused until <day>" (W3).

## Result
15 rows: 13 fixed/match, 1 GAP unchanged (calendar grid sizes not in spec), admin model/public page not readable here. **14 of 15 elements match.**
tsc run on pre-commit tree: 0 errors in branch files. Not verified: browser walk at 390x844, real-data survey, CI jobs.
