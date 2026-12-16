# BRIEF: Pause until a date, W10b (carried toast must clear when the event is live again)

Brief-version: 1
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR
Size: 3 files, about 40 lines
Repo: 123constante/bachata-website. Branch claude/pause-until-w10 (EXISTING, open PR #3339, head d50f2bf00). Commit on top and push. No new PR, no new branch. Never merge or approve.
Do NOT run `gh api`. Read this brief with `git fetch origin brief/pause-until-w10b && git show FETCH_HEAD:docs/briefs/BRIEF-pause-until-w10b.md`.
Behind the EXISTING switches (flags.pauseUntil, flags.organiserMatchEventPage). No new screen, no layout change.

BUG (found by review, see docs/handover/pause-until-w10.md "Not verified"): the carried words "Paused until 23 Dec" show in
RemovedBlock (src/modules/organiser/p3/r4/MatchStates.tsx) with no timeout. After the organiser taps "Start it again" the
message stays on screen next to "Event is live again" until reload.

FIX: `useCarriedWords` returns a `clearRemoved` (clear `removed` and `removedDay`), and `markLive` in
src/modules/organiser/p3/r4/R4EventsMatch.tsx calls it. Both restart paths that call markLive must clear it. A failed
restart must keep the message. Nothing else changes.

TEST (add to src/modules/organiser/p3/v2/__tests__/pauseUntilW10.test.tsx): land on the events list with "Paused until <day>",
tap Start it again, success: "Paused until" gone and "Event is live again" shown; refused restart: message stays.
Run the success test against the unfixed code first and confirm it fails. Run tsc and the p3/v2 + p3/r4 test folders.

Update docs/handover/pause-until-w10.md (remove the follow-up note, add Verified / Not verified for this fix).

## Files
- src/modules/organiser/p3/r4/MatchStates.tsx
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/v2/__tests__/pauseUntilW10.test.tsx
- docs/handover/pause-until-w10.md
