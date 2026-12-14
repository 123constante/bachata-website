# ended-live-again: "Make it live again" must keep the weekly repeat

Branch: `claude/ended-live-again` from main. Model: Sonnet. One PR. 
Size: 5 files, 150 lines
Design: none (db/docs/ci)

## Bug (seen on a real walk, 2026-12-14)
A weekly series is ended, then "Make it live again" is tapped. It goes live but the page reads "Repeats on custom dates":
the weekly rule is gone and no new dates are made.
Cause: the app sends `series.set_lifecycle {to:'live'}`. `series.end_run` cleared the rule, and only the server command
`series.resume_run` (payload `{}`, already live in prod, already in `shared/seriesCommands.ts`) puts it back.

## Fix (both senders, not behind a flag: it is a plain bug fix)
Files are under `src/modules/organiser/p3/`.
1. `v2/EveryBody.tsx` `liveAgain` / `setLife`: when `s.lifecycle_status === 'ended'`, send `series.resume_run` (no Undo). Check this case first.
2. `r4/MatchStates.tsx` `useRestart`, used by the Finished card: same, for an ended series. `PausedBlock` stays `set_lifecycle`.
3. Server refusals that must fall back to today's `set_lifecycle {to:'live'}`: `no_saved_rule: ...` (no rule was saved:
   custom-date series, one-off, or ended long ago) and `invalid_state: only an ended event can be brought back this way ...`.
   Any other refusal is shown as an error and nothing else is sent. The fallback needs its own idempotency key.
   Check how `shared/selfServeErrors.ts` maps messages before matching on the text. Write one shared helper, not two copies.

## Tests
Vitest, both senders: ended sends resume_run only; no_saved_rule then sends set_lifecycle; another error sends nothing more
and shows the error; paused and cancelled behaviour unchanged. Run them against the unfixed code first and say they failed.

## Report
In the PR body: anything left out and why.
