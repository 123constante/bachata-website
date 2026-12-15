# pause-until W3 INVENTORY (paused card, Back on, email links)

Sources: spec/paused.json (screen G), spec/email-link.json + back-on.json (screen J = Keep / Push back landing), current code on main (7b77654).

| # | Item | Where (file:line at main) | State |
|---|------|---------------------------|-------|
| 1 | Paused status pill "Paused" | p3/v2/EveryBody.tsx:136 (`V2.statusPaused`) | exists, unchanged |
| 2 | Paused rows today: "Make it live again" + End + Cancel | p3/v2/EndCard.tsx (`status !== 'Live'` pushes live row) | exists; W3 hides the live row when the card shows (`hideLive`) |
| 3 | Pause tap (live -> paused) | EveryBody.tsx:403 StatusSheet / useEventStatus.tsx `pauseUntil` (W2) | exists (W2) |
| 4 | Resume = `series.set_lifecycle live` | EveryBody.tsx:295 `setLife`, `liveAgain` | exists; W3 adds `resumeNow` (one live command, error to `liveError`) |
| 5 | ws.backOn (YYYY-MM-DD or null) | events/eventModel.ts:37,95 | exists, no screen read it: GAP closed |
| 6 | eventPage.ts hide/show maps (`hide`/`show` = paused/live) | p3/data/eventPage.ts:301-302 | untouched (word "Hidden" is the older Event-status list, not the Every tab card) |
| 7 | "Paused, back <day>" headline (20px/700 orange, box #3b2415 in spec) | spec paused.json | NEW PausedCard.tsx (light page, same numbers) |
| 8 | "Goes live by itself at 6am that day." 14px | spec paused.json | NEW |
| 9 | No date: "Paused since .., no date" + "Add a back-on date" | spec paused.json | PARTLY: card says "Paused, no date yet" + 30-day line; "since <date>" uses ws.pausedOn, not built (GAP-1) |
| 10 | Resume now (48px, orange, 800) | spec | NEW |
| 11 | Change the date (48px, plain) | spec | NEW, opens W2 PauseUntilSheet with `change` words |
| 12 | Change sends `series.set_back_on {back_on}` (date or null) | shared/seriesCommands.ts:220 | wired |
| 13 | Refusals: blocked / retry / date / offline / conflict / other, never raw | data/pauseError.ts, eventStatusModel.ts `pauseFailure` | reused |
| 14 | `series_not_paused` -> kind notPaused -> refresh workspace | pauseError.ts:22 | NEW handling in PausedCard (invalidate workspace key, close picker, "no longer paused" line) |
| 15 | `?pause=keep` : paused card, Keep highlighted, no write (screen J) | spec back-on/email-link | NEW EditorV2 + PausedCard `kept` |
| 16 | `?pause=pushback` : Change the date picker opens | | NEW |
| 17 | Unknown `?pause=` value ignored; not-paused / one-off ignores it | | NEW (dropped, nothing opens) |
| 18 | Param cleared after use (like `night`/`tab`) | EditorV2.tsx ?open=when pattern | NEW: becomes `tab=every` so the card stays |
| 19 | Logged-out email link: sign in then land on Keep / Push back (spec email-link) | auth redirect | GAP-2: not in this slice; depends on the sign-in return path keeping the query |
| 20 | Flag OFF = unchanged | flags.pauseUntil | yes |

Coverage: 18 built or reused of 20 rows; 2 GAPs (1: "Paused since <date>" line; 2: logged-out return path).
