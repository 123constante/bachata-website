# Pause until a date, W10 inventory (Push back quick picks, toast after Pause)

Written BEFORE any code change, from origin/main 2164e9d. Paths under `src/modules/organiser/p3/`.
Admin app: has NO quick picks and NO toast for these two behaviours (it has no Pause-until picker in
this flow). Nothing there to mirror.

## Behaviour 1: quick picks (1 week / 2 weeks / 1 month)

| # | Field / state / option | Where | Today | GAP? |
|---|---|---|---|---|
| 1 | `pausePicks(nights, today)` counts 7 / 14 / 30 days from TODAY | v2/eventStatusModel.ts:253 | from today only | GAP: push mode should count from backOn |
| 2 | Upper limit today+365 | v2/eventStatusModel.ts:255 | today+365 | keep (NOT backOn+365) |
| 3 | Lower limit: tomorrow | v2/eventStatusModel.ts:254 | tomorrow | keep; push also never on/before backOn |
| 4 | Picks de-duplicated by date | v2/eventStatusModel.ts:259 | yes | ok |
| 5 | Calendar window `inPauseWindow` | v2/eventStatusModel.ts:234 | tomorrow..today+365 | unchanged |
| 6 | Sheet computes picks | v2/EventStatusSheets.tsx:157 | `pausePicks(p.nights, p.today)` | GAP: no base-date prop |
| 7 | Sheet props (`today`, `nights`) | v2/EventStatusSheets.tsx:121-140 | no `from` | GAP: add `pickFrom` |
| 8 | Push mode state `push` | v2/PausedCard.tsx:43 | true from the email's Push back link | ok |
| 9 | Push nights filter `n > ws.backOn` | v2/PausedCard.tsx:51 | after backOn only | ok, but picks still count from today: GAP (walk: one pick survives with backOn 20 Jan) |
| 10 | Change the date (push false) | v2/PausedCard.tsx:80,100 | counts from today | keep |
| 11 | Add a back-on date (Not sure yet card, push false) | v2/PausedCard.tsx:96 | counts from today | keep |
| 12 | Push with no back-on date (`ws.backOn` null) | v2/PausedCard.tsx:51 | all nights, from today | keep |
| 13 | First Pause (EventStatus) | v2/useEventStatus.tsx:156 (sheet mount) | counts from today | keep |
| 14 | No nights after backOn: empty picks, "No coming dates to pick." | v2/EventStatusSheets.tsx:231-233, eventStatusModel.ts:221 | existing empty words | keep, test |
| 15 | backOn > 335 days away: 1 month / 2 weeks / 1 week may pass today+365 | eventStatusModel.ts:259 (`d <= last`) | dropped | keep, test no crash |
| 16 | Blocked / error / offline states of the sheet | v2/EventStatusSheets.tsx:179-215 | unchanged | none |
| 17 | Double tap on the confirm | v2/EventStatusSheets.tsx:163 (`if (p.busy) return`), PausedCard.tsx:62, useEventStatus.tsx:113 | sends once | test |

## Behaviour 2: toast after Pause

| # | Field / state / option | Where | Today | GAP? |
|---|---|---|---|---|
| 18 | `pauseUntil` success | v2/useEventStatus.tsx:117-118 | saveNow label 'Paused', then `done(P3_PATHS.events)` with NO state | GAP: zero toasts |
| 19 | saveNow toast is component state of the editor | v2/saveNow.ts:48,77 | unmounts on navigate, so 'Paused' never shows | root cause |
| 20 | `done(to, state)` carries router state | v2/useEventStatus.tsx:89 | used by Remove (`p3Toast`) | reuse |
| 21 | Reader with flags.organiserMatchEventPage ON | r4/MatchStates.tsx:20-38 (`useCarriedWords`), r4/R4EventsMatch.tsx:70,236,282 (`RemovedBlock`) | reads `p3Toast` | reuse: exactly ONE block |
| 22 | Reader with organiserMatchEventPage OFF | r4/r4Notices.tsx:29 (`RemovedToast`), R4EventsMatch.tsx:224 | `!evp` only | the other reader; no double |
| 23 | Toast words: "Paused until <day>" | new, `dayMonth` eventStatusModel.ts:231 (same as the sheet button) | none | GAP |
| 24 | Not sure yet: "Paused" | new | none | GAP |
| 25 | Refused pause: stays, keeps date | useEventStatus.tsx:119 | no navigation | keep, test |
| 26 | Flags-off Pause (`pause`, PauseSheet) | useEventStatus.tsx:110 | done(events), no toast | DO NOT CHANGE |
| 27 | Switch `flags.pauseUntil` off | useEventStatus.tsx:155 | PauseSheet path | unchanged, test |

Coverage: 27 rows; 7 GAPs (1, 6, 7, 9, 18, 23, 24), all closed by this slice; 20 rows unchanged and covered by existing or new tests.
