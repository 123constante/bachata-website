# BRIEF: Pause until a date, Website slice W10 (two walk gaps: Push back picks, toast after Pause)

Brief-version: 1
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR
Size: 5 files, about 80 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/pause-until-w10, one PR. Push and report. Never merge or approve.
Do NOT run `gh api`. Read this brief with `git fetch origin brief/pause-until-w10 && git show FETCH_HEAD:docs/briefs/BRIEF-pause-until-w10.md`.
Behind the EXISTING switch flags.pauseUntil (OFF = byte-for-byte today). No new screen, no layout change.

INVENTORY FIRST: before changing code, write docs/handover/pause-until-w10-INVENTORY.md listing every field, state and option these two behaviours touch (push / change / first pause / not sure yet / blocked / error; admin app has no quick picks and no toast here: say so), each with file:line, GAPs listed. End with a coverage count.

DO (files under src/modules/organiser/p3/v2/):
1. Push back quick picks. Accepted rule: "same quick picks, new date AFTER the old one". Today `pausePicks(nights, today)` counts 1 week / 2 weeks / 1 month from TODAY, so with a far back-on date (e.g. 20 Jan) only one pick survives. In push mode (PausedCard `push` true and ws.backOn set) count from ws.backOn: 1 week after it, 2 weeks, 1 month, each landing on the next real night on/after the count, never on or before backOn. The upper limit stays today+365 (NOT backOn+365). Change the date (push false), a first Pause, and push with no back-on date keep counting from today. PauseUntilSheet (EventStatusSheets.tsx) needs a prop for the base date.
2. Toast after Pause. Accepted rule: the toast reads "Paused until <day>" (same day format as the sheet button, e.g. "Paused until 23 Dec"; reuse the existing day helpers); Not sure yet keeps "Paused". Today useEventStatus.tsx pauseUntil passes 'Paused' and then navigates to the events list, and on the walk no toast was visible. Confirm by reading code, then fix with the existing mechanism: done(P3_PATHS.events, { p3Toast }) is read by r4/MatchStates.tsx. Make sure exactly ONE toast is visible, not zero and not two, on the list the organiser lands on with flags.organiserMatchEventPage on. If another reader is needed for that list, use it. Do not change what flags-off Pause does.
3. Tests: pausePicks from a far back-on date gives three picks, all after backOn; capped at today+365; push with null backOn = from today; change mode unchanged; after pauseUntil succeeds the navigation state carries "Paused until <day>" (and "Paused" for Not sure yet); a refused pause navigates nowhere and keeps the picked date.

FAILURE LIST (tested): backOn more than 335 days away (fewer picks, no crash); no nights after backOn (no picks, existing empty words); double tap sends once; switch off.

Handover docs/handover/pause-until-w10.md with Verified / Not verified.

## Files
- src/modules/organiser/p3/v2/eventStatusModel.ts
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/PausedCard.tsx
- src/modules/organiser/p3/v2/useEventStatus.tsx
- src/modules/organiser/p3/v2/__tests__/pauseUntilW10.test.tsx
- docs/handover/pause-until-w10.md
- docs/handover/pause-until-w10-INVENTORY.md
