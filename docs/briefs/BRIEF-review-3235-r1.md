Branch: claude/review-3235-r1
Size: 1 file, 20 lines
Brief-version: 2
Design: none (docs: review)

# Review of PR #3235, round 1

Review only; fix nothing. PR head d7fd4ff71183f1bb81d15dc88bc39f1fb539966b, branch claude/p360-weekly-link, base main. Builder brief: on a weekly night in 'link' state, "change every <day>" opens the series link sheet when the series has default_ticket_url; otherwise it still goes to Tickets. Check the diff against main: both callers (NightBody.tsx, NightCard.tsx) pass an onLink that really opens LinkSheet for the series; saving there changes what the public page shows for that night (consider a night that also has its own link override); other price sheet states unchanged; tests and tsc pass. Also say why any PR check is red.

## What main lacks
- the review document -- grep: Review of PR 3235

## Files
`docs/review/3235-r1.md`

## Output
Title `# Review of PR 3235 r1, head d7fd4ff71183f1bb81d15dc88bc39f1fb539966b`, a heading exactly `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, then one line per finding with file:line. Push once. Never merge, approve or apply.
