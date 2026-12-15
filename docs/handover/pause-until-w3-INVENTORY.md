# pause-until W3 INVENTORY (paused card, fix round 1)

Sources: frozen mockup v3 (artifact SWMpAshV7Uce2xm38kaEBR, screens G paused, B picker, J), compared on the CSS numbers in its source. docs/briefs/pause-until-app/spec/*.json is not in this repo or on any branch, so the mockup source was the spec. Admin app editor and public page: not in this repo (no change here).

| # | Field / state / option (screen G) | Where (file) | State |
|---|------|------|-------|
| 1 | Section: bg #201a27, 1px #493e57, radius 18, padding 16, gap 10 | eventStatus.css `.pu-paused` | matches |
| 2 | Target box: bg #3b2415, 1px rgba(251,138,60,.55), radius 12, padding 10/14 | `.pp-target` | matches |
| 3 | Head "Paused, back Wed 20 Jan" 20px/700 #ffa668 | PausedCard.tsx, `PAUSED_CARD.head` | matches |
| 4 | "Goes live by itself at 6am that day." 14px, line-height 20.3px, #f1ecf5 | `PAUSED_CARD.auto` | matches |
| 5 | Resume now: bg #fb8a3c, text #1b1208, 800, min 48 | `.pp-go`, EveryBody `resumeNow` (noUndo) | matches |
| 6 | Change the date: bg #272030, 1px #493e57, #f1ecf5, radius 12, 15px | `.pp-btn`, W2 PauseUntilSheet `change` | matches |
| 7 | No date: "Paused since <d>, no date. Add a back-on date" (13px #ada2b9, tappable bold control opens picker) | `PAUSED_CARD.noDate/addDate`, `.pp-card`, `.pp-link` | built (since-date from ws.pausedOn; "Paused, no date." if pausedOn is null) |
| 8 | Card position: directly under title / "Every Wednesday - Paused" | EveryBody.tsx first child of the tab | built |
| 9 | Keep landing: highlight only, no new words | `data-kept`, border-color #fb8a3c (same 1px) | built, "Kept. Nothing changed." removed |
| 10 | Push back: later dates only | PausedCard `push` filter n > ws.backOn | built |
| 11 | Change mode words (Saving, We could not save the date, Can't change the date yet) | eventStatusModel PAUSE_UNTIL.change*, EventStatusSheets | built |
| 12 | "no longer paused" survives the card | EveryBody `pausedNote` (page-level status line) | built |
| 13 | ?pause= follows the same condition as the card | PausedCard `pausedCardShows`, EditorV2 | built |
| 14 | Screen J sign-in landing | n/a | GAP (own later slice, per brief) |

Coverage: 13 of 14 rows built or matching; 1 GAP (screen J sign-in landing, out of scope). Loading/error/resuming words kept as allowed.
