# Fix review 3097 r1 BLOCK (PR #3097, branch claude/ev-shell-w5b-status)

Read `docs/review/3097-r1.md` on branch claude/review-3097-r1 (`git fetch origin claude/review-3097-r1 && git show FETCH_HEAD:docs/review/3097-r1.md`). Work on the existing branch claude/ev-shell-w5b-status. Never run `gh api`. Flag off unchanged.

Size: 5 files, 200 lines

F1: the end sheet and `endDo` must use one shared numeric rule weekday (`ownerWeeklyRule(series)?.weekdays[0]`, same `day` fallback), from one helper both `EveryBody` and `useEventStatus` call. `EndSheet` takes it as a prop. Test through `EventStatus` with a Friday rule and `day="Saturday"`: only Fridays offered, and a tap reaches the save with no weekday error. The test must fail on 49d76cabb.
F2: the shared helper also gives one fallback when the weekday is unknown; sheet and `endDo` agree.
F3: skip.

Done: CI green, PR body still passes its checks. Commit, push, last commit subject ends `[worker-done <ticket>]`.
