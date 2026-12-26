Brief-version: 2
Branch: claude/review-3739-r1

# Review PR #3739 (branch claude/hunt-w3-misc), round 1, deep (saves and view counts)

Independent review. Change no product code and no test. The bugs and the rules the builder had are in branch brief/hunt-w3-misc, file docs/briefs/hunt-w3-misc.md: check each bug is really fixed at its cause, its test would fail without the fix, typed input is never lost, nothing on screen changed beyond the bug, and no new break. A block needs proof from current code or a run command. Unit shards 1, 2 and 4 are red (teacherWorld.matrix, organiserPage.matrix, a then-of-undefined TypeError among them): name every failing test, say whether the code or the test is wrong, and the fix.

Write the review to docs/review/3739-r1.md: the reviewed head sha, a verdict (PASS, PASS WITH NITS or BLOCK), then each blocking finding as path:line, proof and fix, then nits. Include in the findings every fix needed to turn the red checks green (the label check "gate" is expected to be red). Commit only that file and push claude/review-3739-r1.

## What main lacks
- changes: independent review of this PR -- grep: review_3739_r1_done

## Files
docs/review/3739-r1.md
