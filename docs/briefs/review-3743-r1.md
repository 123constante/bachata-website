Brief-version: 2
Branch: claude/review-3743-r1

# Review PR #3743 (branch claude/hunt-w3-organiser), round 1, deep (saves)

Independent review. Change no product code and no test. The bugs and the rules the builder had are in branch brief/hunt-w3-organiser, file docs/briefs/hunt-w3-organiser.md: check each bug is really fixed at its cause, its test would fail without the fix, typed input is never lost, nothing on screen changed beyond the bug, and no new break. A block needs proof from current code or a run command. Checks "unit-shard 3/4" and "unit (Europe/London, full)" are red (src/components/account/profiles/__tests__/organiserLinkSwapD3b.test.ts on AboutYouScreen among them): name every failing test and the fix.

Write the review to docs/review/3743-r1.md: the reviewed head sha, a verdict (PASS, PASS WITH NITS or BLOCK), then each blocking finding as path:line, proof and fix, then nits. Include in the findings every fix needed to turn the red checks green (the label check "gate" is expected to be red). Commit only that file and push claude/review-3743-r1.

## What main lacks
- changes: independent review of this PR -- grep: review_3743_r1_done

## Files
docs/review/3743-r1.md
