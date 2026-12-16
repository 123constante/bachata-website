# BRIEF: independent review of website#3339 (round 1)

Brief-version: 1
Size: 1 file
Repo: 123constante/bachata-website. Review only: change no code. Do NOT run `gh api`.
PR head 75332976a66e3092e323362054941315870aa3c7 (branch claude/pause-until-w10). Review `git diff origin/main...75332976a`.
Specs: brief/pause-until-w10:docs/briefs/BRIEF-pause-until-w10.md and brief/pause-until-w10b:docs/briefs/BRIEF-pause-until-w10b.md.

Screen with saves: check quick picks dates (from back-on date in push mode, cap today+365), exactly one "Paused until <day>"
message, it clears after a restart and stays after a refused one, nothing changes with flags.pauseUntil off, and the new
tests really fail without the fix. Report only problems with a concrete failing input.

Write docs/review/3339-r1.md and push it on claude/review-3339-r1 (branched from the PR head). First line:
`# Review website#3339 r1, head 75332976a66e3092e323362054941315870aa3c7`. Exactly one line
`## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. No other "head <sha>" text elsewhere.

## Files
- docs/review/3339-r1.md
