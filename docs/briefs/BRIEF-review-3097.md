# Independent review r1: website PR #3097 (organiser end-sheet date rule, flag organiserMatchEventPage)

You are the reviewer, not the builder. Review head 49d76cabbf12ccd1eb689bdab982b0abc9e852cd: `git fetch origin main claude/ev-shell-w5b-status`, `git diff origin/main...origin/claude/ev-shell-w5b-status`.
Never run `gh api`. Change no source file. Push only `claude/review-3097-r1`.
Spec: `docs/briefs/BRIEF-ev-shell-w5b-status.md` on branch brief/ev-shell-w5b.

Deep review (screens that save). Check: the two offered dates are the soonest non-cancelled dates >= today on the series weekday, and `endDo` accepts every offered date; edge cases (no dates, one date, today is a date, added non-rule date, cancelled date, London day boundary); flag off unchanged; tests really prove each rule.

Output: one file `docs/review/3097-r1.md`, with exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, and the text `head 49d76cabbf12ccd1eb689bdab982b0abc9e852cd`. Each finding: file:line, severity, fix.
Save and push it, and end the last subject line with `[worker-done <ticket>]`.
