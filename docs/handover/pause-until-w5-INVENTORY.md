# pause-until W5 — inventory: every place a pause date is printed

Mockup v4 cases: (A) back-on same year, <=183 days -> "Wed 23 Dec"; (B) back-on next year -> "Wed 20 Jan 2027";
(C) same year, >183 days -> with year; (D) no date / past -> no date words.
Rule lives ONCE: `longDay(key, today)` in `src/modules/organiser/p3/v2/eventStatusModel.ts`.

| # | Place | file:line (after W5) | Before W5 | After W5 | GAP |
|---|-------|----------------------|-----------|----------|-----|
| 1 | Public banner second line | src/modules/event-page/bento/EventPausedBanner.tsx:27-30 (`backOnLongLabel`) | `backOnLabel`, never a year | flag ON: longDay; past/null -> old line | none |
| 2 | Public banner first line + chip | EventPausedBanner.tsx:47-58 | "On hiatus — no upcoming dates" + PAUSED chip | flag ON: "On hiatus · PAUSED", no chip; OFF unchanged | none |
| 3 | BentoPage paused banner wiring | src/modules/event-page/bento/BentoPage.tsx:808-811 | backOn only | + `pauseUntil={flags.pauseUntil}` | none |
| 4 | Paused card head | src/modules/organiser/p3/v2/PausedCard.tsx:49 | shortDay | longDay | none |
| 5 | Paused card changed toast | PausedCard.tsx:63 | shortDay | longDay | none |
| 6 | Paused card noDate ("Paused since 10 Nov") | PausedCard.tsx:92 | dayMonth | unchanged (a PAST day; not in brief list) | GAP-1: a pause older than a year prints no year |
| 7 | Paused card header (name, Every <weekday> · Paused) | PausedCard.tsx:80-83, model `pausedEveryLine` | absent | added | none |
| 8 | Sheet quick-pick sub labels | src/modules/organiser/p3/v2/EventStatusSheets.tsx:202 | shortDay | longDay ("1 month" -> "Wed 20 Jan 2027") | none |
| 9 | Sheet chosen-date line (Back on box) | EventStatusSheets.tsx:212 | shortDay | longDay | none |
| 10 | Sheet kept target (error/offline) | EventStatusSheets.tsx:153 | shortDay | longDay | none |
| 11 | Blocked title line | EventStatusSheets.tsx:169 | dayMonth | longDay minus weekday ("20 Jan 2027") | none |
| 12 | Blocked date list | EventStatusSheets.tsx:170 | shortDay | longDay | none |
| 13 | Go button "Pause until 20 Jan" / "Back on 20 Jan" | EventStatusSheets.tsx:150, 189 | dayMonth | unchanged (not in brief list) | GAP-2: button has no year in case B |
| 14 | Calendar day aria-label | src/modules/organiser/p3/v2/PauseCalendar.tsx:47 | shortDay | unchanged (file not in brief) | GAP-3: screen-reader label has no year |
| 15 | Other shortDay callers (NightBody, NightChanged, PriceSheet, r4*, raffle) | not pause dates | — | out of scope | none |

Coverage: 15 places listed; 11 match mockup v4 in all four cases; 3 GAPs (6, 13, 14) left by brief scope; 1 out of scope.
