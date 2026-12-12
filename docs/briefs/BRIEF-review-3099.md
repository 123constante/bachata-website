# Independent review r1: website PR #3099 (organiser night hub going row and tiles, flag organiserMatchEventPage)

You are the reviewer, not the builder. Review head 9d19c3cd1dfc325794895e81154472f599370c6d: `git fetch origin main claude/ev-shell-w5b-hub`, `git diff origin/main...origin/claude/ev-shell-w5b-hub`.
Never run `gh api`. Change no source file. Push only `claude/review-3099-r1`.
Spec: `docs/briefs/BRIEF-ev-shell-w5b-hub.md` on branch brief/ev-shell-w5b.

Deep review (screens that save). Check: flag off DOM and words unchanged; tile counts never show a wrong number while loading or on error; guest and raffle sheets open and save as before; no money tile; how Sold behaves with and without the new optional props (no dead control); CSS matches the spec values; tests really prove each rule.

Output: one file `docs/review/3099-r1.md`, with exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, and the text `head 9d19c3cd1dfc325794895e81154472f599370c6d`. Each finding: file:line, severity, fix.
Save and push it, and end the last subject line with `[worker-done <ticket>]`.
