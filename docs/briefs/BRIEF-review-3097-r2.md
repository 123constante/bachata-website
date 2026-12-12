# Independent review r2: website PR #3097 (end-sheet date rule)

You are the reviewer, not the builder. Review head a76b10a55fe06f5e0fd3ba74ec41dad76d9c212d: `git fetch origin main claude/ev-shell-w5b-status`, `git diff origin/main...origin/claude/ev-shell-w5b-status`.
Never run `gh api`. Change no source file. Push only `claude/review-3097-r2`.
r1 was BLOCK: `docs/review/3097-r1.md` on branch claude/review-3097-r1. Check F1 and F2 are fixed: sheet and `endDo` use one shared rule weekday, a test through the real source of the weekday proves it, flag off unchanged. Look for new faults in commit a76b10a55.

Size: 1 file, 80 lines

Output: one file `docs/review/3097-r2.md`, with exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, and the text `head a76b10a55fe06f5e0fd3ba74ec41dad76d9c212d`. Each finding: file:line, severity, fix.
Save and push it, and end the last subject line with `[worker-done <ticket>]`.
