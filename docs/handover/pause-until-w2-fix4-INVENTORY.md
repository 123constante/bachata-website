# pause-until W2 fix4 INVENTORY (written before the build)

Sources: frozen mockup v3 (artifact SWMpAshV7Uce2xm38kaEBR, screen B: `calcells()` + its CSS, screen L), spec JSONs `back-on.json` / `loading.json` on branch brief/pause-until-w2 (docs/briefs/pause-until-app/spec/). Code lines cite head 8feeac44.

Admin app event model (bachata-admin-11april) and the public page: other repos, not readable from this session (scope is this repo only). **GAP, not verified.** The Website event model fields used: `ws.dates[].occurrence_date`, `ws.dates[].lifecycle_status` (`cancelled`), `ws.series.removed_dates` (seriesModel.ts:41, :136).

## Fields, states and options of the Pause sheet (Website)
| # | Element | Where (8feeac44) | Mockup / spec value | Before fix4 | After fix4 |
|---|---|---|---|---|---|
| 1 | Title "Pause <name>" | EventStatusSheets.tsx:174 | h1 22px 700 #F1ECF5 | match | match |
| 2 | "When is it back?" | EventStatusSheets.tsx:175 | h2 16px 700 | match | match |
| 3 | Quick tiles 1 week / 2 weeks / 1 month | EventStatusSheets.tsx:177-180 | 158x55, #272030, 1px #493E57, r12, pad 8/12 | match | match |
| 4 | "Pick a date" tile | EventStatusSheets.tsx:181 | `sel` only when pick is a calendar day | GAP: pressed when calendar merely open (`cal \|\| customPick`) | pressed only when a calendar pick exists |
| 5 | "Not sure yet" | EventStatusSheets.tsx:187 | 324x48 quiet #ADA2B9; sel #3B2415 | match; but placed AFTER the calendar | order fixed: right after the grid |
| 6 | Order | EventStatusSheets.tsx:176-194 | grid, Not sure yet, calendar card, Back-on box, no-date card, go, Back, note | GAP: calendar before Not sure yet | match |
| 7 | Calendar card | PauseCalendar.tsx:26, eventStatus.css:79 | `.card` bg #272030, 1px #493E57, r12, pad 10px 12px | GAP: no card | match |
| 8 | Month label | PauseCalendar.tsx:29 | `<b>January 2027</b>` 16px bold | match | match |
| 9 | Month nav | PauseCalendar.tsx:28,30 | mockup has one month, no nav (real data spans months) | GAP (kept, needed) | kept, capped at last night / today+365 |
| 10 | Weekday labels | PauseCalendar.tsx:6, css:82 | `M T W T F S S` 11px #ADA2B9 | GAP: Mo Tu..., 13px | match |
| 11 | Day cells | css:83 | min-h 40, pad 0, r12, 15px, #272030, 1px #493E57, grid gap 4 | GAP: r10 | match |
| 12 | Off day | css:85 | opacity .3, not tappable | match | match |
| 13 | Selected day | css:84 | bg #3B2415, border #FB8A3C, #FFA668, 800 | GAP: orange fill #FB8A3C/#1b1208 | match |
| 14 | Which days are tappable (B1) | PauseCalendar.tsx:35, EventStatusSheets.tsx:134,184 | only the event's real coming nights (mockup: the 4 Wednesdays) | GAP: every day of those weekdays; past one-offs open a weekday; cancelled/removed not excluded | `disabled = !nightSet.has(key)`; set = not cancelled, not in removed_dates, >= tomorrow, <= cap |
| 15 | Calendar max | EventStatusSheets.tsx:184 | last known night or today+365, earlier wins | GAP: always today+365 | match |
| 16 | Tap a day | EventStatusSheets.tsx:185 | calendar stays open (`S.cal` unchanged) | GAP: closes | stays open |
| 17 | Back-on box | EventStatusSheets.tsx:189 | `.target` #3B2415, 1px rgba(251,138,60,.55), r12, pad 10/14; b 20px #FFA668 | match | match |
| 18 | Back-on line (S1) | css:75 | p 14px, lh 1.45 = 20.3px, #F1ECF5, margin 0 | GAP: #fff, margin-top 4px, lh 20px | match |
| 19 | No-date line (B3) | EventStatusSheets.tsx:194 | `.card` (#272030, 1px #493E57, r12, pad 10/12), 14px #F1ECF5 | GAP: plain 13px sub text | match |
| 20 | Go button | css:64 | 324x48 #FB8A3C, #1b1208, 800 | match | match |
| 21 | Back button + note | EventStatusSheets.tsx:197-198 | 324x48; note 13px #ADA2B9 lh 18.85 | match | match |
| 22 | Loading (S2) | none | loading.json: h1; card 324x82 op .5; 4 cards 158x78 op .5 gap 8; p.sub "Loading" | GAP: no skeleton when dates unknown | skeleton while ws.dates unknown |
| 23 | Saving (S2/S3) | EventStatusSheets.tsx:178-196 | picker + chosen date stay; Pausing&hellip;; second tap ignored | tiles disabled, calendar days NOT disabled | tiles, Not sure, calendar days and nav disabled |
| 24 | Refusal keeps the sent date (S3) | EventStatusSheets.tsx:140,146,166 | "Your date is kept" shows the date sent | used live `pick` | uses the date that was sent |
| 25 | Blocked / error / no-signal screens | EventStatusSheets.tsx:142-171 | screens C, X, N | match | match (out of scope beyond #24) |

Out of scope: toast text (W3).

## Coverage
Before fix4: 13 of 25 match. After fix4 (target): **24 of 25 elements match**; #9 month nav stays a deliberate GAP (the mockup draws one fixed month; real series span months). Admin event model / public page: not readable here (GAP, not counted).
