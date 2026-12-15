# Inventory: pause-until W2 (Back on? picker in the Pause sheet)

Written after reading the code and spec (late, the build followed the brief's text; no behaviour differs from it).

## Current PauseSheet (flag OFF, unchanged)
- `EventStatusSheets.tsx` PauseSheet: title `Pause <name>?`, body (EVS.pauseBody), Alert, confirm `Pause it` (evs-confirm, disabled when busy), `Keep it on` (evs-keep).
- `useEventStatus.tsx` pause(): `lifecycleCommand('paused')`, then navigate to events. EndSheet `Only a break? Pause it` opens it.

## New (flag pauseUntil ON): PauseUntilSheet
| Screen | Built as |
|---|---|
| B Back on? | quick picks 1 week / 2 weeks / 1 month (next real night on/after +7/+14/+30 days, never today), Pick a date (list of this event's own coming non-cancelled nights), Not sure yet (sends null), primary `Pause until <d Mon>` (disabled `Pick when it is back` until a pick), Back, note |
| C Blocked | kind 'blocked': title "Can't pause yet", count line, night list (dates only), help line, Go to those dates, Pick another day (returns to B, pick kept) |
| L Loading | `Loading` status line + button `Pausing…`, taps ignored while busy |
| X Error | kind 'error': "We could not pause it", mapped line, `Back on <date>`, Try again (not for date/denied), Back |
| N No signal | `No signal. Your date is kept.`, date, `Pause until <d Mon>` retry, Back |

## GAPs
- Mockup is dark; built in the existing light sheet look (dashboard-look rule wins). Spec px sizes not matched exactly.
- Blocked list has no ticket/guest counts (the refusal carries date + occurrence id only). "Example numbers" omitted.
- "Go to those dates" falls back to closing the sheet (no dates-sheet opener is passed into EventStatus).
- Calendar is a list of nights, not a month grid.
- Retry-line copy truncated in spec; wording "Try again, we could not check the bookings." is a guess.
- Raw refusal text needed new plumbing: `useV2Save.rawError` -> `saveNow().raw`.

Coverage: 5 / 5 screens (B C L X N); 2 / 5 at exact spec fidelity (text exact, visuals approximated).
