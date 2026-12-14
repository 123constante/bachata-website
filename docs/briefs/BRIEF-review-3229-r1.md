Branch: claude/review-3229-r1
Size: 1 file, 20 lines
Brief-version: 2
Design: none (docs: review)

# Review of PR #3229, round 1

Review only; fix nothing. PR head 90eb80666edaef0cfdba791dbc3b0100e58a09c1, branch claude/p429-pass-refusal-web, base main. Aim: when series.remove is refused because of whole-event pass orders, the organiser is told to ask the team and is never told to cancel a date (cancelling a date cannot clear a pass order). The server side is admin PR #3396 (branch claude/p429-pass-refusal-db in 123constante/bachata-admin), which reports kind "passes"; this web change ships FIRST. Check: the web code is safe against the server both before and after that migration; non-pass refusals read as before; copy is plain and points at nothing that does not exist; tests and typecheck pass. Say why any PR check is red.

## What main lacks
- the review document -- grep: Review of PR 3229

## Files
`docs/review/3229-r1.md`

## Output
Title `# Review of PR 3229 r1, head 90eb80666edaef0cfdba791dbc3b0100e58a09c1`, a heading exactly `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, then one line per finding with file:line. Push once. Never merge, approve or apply.
