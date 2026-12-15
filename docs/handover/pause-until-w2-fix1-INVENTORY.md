# Inventory: pause-until W2 fix1 (screens B, C, L, X, N vs spec JSON)

Spec: docs/briefs/pause-until-app/spec/{back-on,blocked,loading,error,no-signal}.json (branch brief/pause-until-w2). The review file docs/review/3291-r1.md (branch claude/review-3291-r1) does not exist on the remote; the brief's list was followed.
Legend: BUILT = text/behaviour exact; FIXED = fixed in this PR; FIX2 = look gap, not in this brief.

## B Back on?
| Element | Status |
|---|---|
| h1 "Pause Coco Loco" 22/700 | BUILT text; look FIX2 |
| h2 "When is it back?" 16/700 | BUILT text; look FIX2 |
| 1 week / 2 weeks / 1 month tiles with sub-date, 158x55 | BUILT text; size/colour FIX2 |
| "Pick a date" tile | BUILT; month calendar is a list of nights: FIX2 |
| "Not sure yet" quiet button | FIXED (B1): a choice only; shows "Paused with no date. We remind you after 30 days." |
| Main button | FIXED (B1): "Pause" for no date; "Pause until <d Mon>"; "Pick when it is back" when nothing chosen |
| "Back on <Wed 20 Jan>" box + "Hidden from the calendar until then. It goes live by itself that morning." | FIXED (B2); orange box colours FIX2 |
| "Back" button, note "Back goes to the event. Nothing is saved until you tap Pause." | BUILT |
| Dates limited to tomorrow..today+365 | FIXED (S2) |
## C Blocked
| h1 "Can't pause yet", count head, dates list, help line, Go to those dates, Pick another day | BUILT text |
| "Go to those dates" | FIXED (S3): navigates to the event's All dates page |
| Red card, "tickets sold / guest list" sub-lines, "Example numbers" | FIX2 / cannot match (refusal carries date + id only, no counts) |
## L Loading
| "Loading" line, button "Pausing…", second tap ignored | BUILT; skeleton cards FIX2 |
## X Error
| "We could not pause it", mapped line, "Back on <date>", Try again, Back | BUILT text; red card + orange target box look FIX2 |
| Retry line | FIXED (S1): "Try again, we could not check bookings" |
| Too-far refusal | FIXED (S2): own line "Pick a day within a year" (wording is not in the spec; owner to confirm) |
## N No signal
| "No signal. Your date is kept.", "Back on" date, "Pause until 20 Jan", Back | FIXED (N2): only spec copy; the no-date case reads "Pause"; toast/box look FIX2 |
| Spec annotation "Slow phone..." | design note, not shown |

Coverage: text/behaviour 5 of 5 screens match; visual look 0 of 5 (all FIX2).
