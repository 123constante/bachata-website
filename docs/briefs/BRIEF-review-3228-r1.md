Branch: claude/review-3228-r1
Size: 1 file, 20 lines
Brief-version: 2
Design: none (docs: review)

# Review of PR #3228, round 1

Review only; fix nothing. PR head 6f86ed65ffd1bf61f43e41c632250bf5e9e83c9b, branch claude/paused-remove-dates, base main. Aim of the change: the organiser Remove sheet for a paused event must not count nights from the pause day on, because the server does not keep them. Check the diff against main: `removePlan` matches what series.remove really does server-side (including the pause day itself and tonight's "ran" answer); `paused_on` really arrives from admin_event_workspace_p5 (if the RPC does not return it, the fix does nothing: that is a BLOCK); live, draft and ended events unchanged; tests and tsc pass. Also say why any PR check is red.

## What main lacks
- the review document -- grep: Review of PR 3228

## Files
`docs/review/3228-r1.md`

## Output
Title `# Review of PR 3228 r1, head 6f86ed65ffd1bf61f43e41c632250bf5e9e83c9b`, a heading exactly `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, then one line per finding with file:line. Push once. Never merge, approve or apply.
