# BRIEF: keep-past-ui fix 1 (review r1 FAIL on website#3081)

Size: 2 files, 30 lines

Branch: claude/keep-past-ui (already exists, has PR #3081; add one commit, do not rebase or force-push).

## Defect
`src/modules/organiser/p3/data/eventPage.ts`, `removePlan`: it sets `stays` from dates after `created_at`
for every status. The server (`series.remove`) can only END an event that is `live` or `paused`. A draft that
never went live is archived and leaves the organiser's list, yet the screen says "Stays on your page" and
"Moved to Finished."

## Fix
In `removePlan`, count kept dates only when the series status is `live` or `paused` (the same status field the
status rows in this file read). Otherwise `stays` is false and `staysText` is null. Leave `tonight`, `going`,
`command` and `removeBlocked` unchanged.

## Tests
In `src/modules/organiser/shared/__tests__/seriesCommands.test.ts`, give the existing removePlan cases a live
status and add rows: draft with past dates (stays false, text null), pending_review with past dates (stays
false), paused with past dates (stays true). Run the new rows against the unfixed code first and say they failed.

## Done
tsc: 0 errors in touched files. vitest src/modules/organiser passes. Replace the text of
docs/briefs/HANDOVER-keep-past-ui.md "Verified / Not verified" with this run's result. Push. Do not open a PR.
