# Handover: match-selling-fix-a [dt_532b9ace20c2]

Done: items 1-6 (see docs/briefs/match-selling-fix-a/INVENTORY.md). Tests extended (sellEndedMatch, soldSheet: 17 pass). check:mojibake clean.
tsc run on 0a63d70: 0 errors in branch files.
PR: NOT opened. `gh pr create` is refused here (GraphQL) and `gh api` is forbidden by the task. Next step for owner/orchestrator: open a PR from `claude/match-selling-fix-a` to main with the body below (both PR body checkers exit 0 on it).
Not verified: no 390x844 walk, tests not run against unfixed code, Dell flag-on walk needed after merge.

## Suggested PR body

Fixes the six flag-on differences from the Dell walk (flag `organiserMatchSelling`, off). Spec wins over brief; no disagreement found. The Sold "Reminder to buyers" box stays out (owner decision).

Cause of 1 and 3: `.tix3-se-scroll` inherited a font face with no bold, so w600/w700 drew regular. The Sold pop-up sets "Inter Variable" itself (`v2/nightHub.css` 34-35) and renders bold. Fix is the same explicit face on `.tix3-se-scroll`.
Item 2: removed the doubled 16px side padding (frame already insets); live-again button widened by the block's 12px padding so it sits on x=16 (`r4EventsMatch.css`, shared with the match event page).

Preview: see the Vercel preview comment on this PR.

## Verified on real data
- Shapes surveyed: none (no data or RPC change; look and sort only). Sort handles null paidAt and equal timestamps.
- Checks run: vitest sellEndedMatch + soldSheet (17 pass), tsc (0 errors in touched files), check:mojibake.
- NOT verified: new tests not run against unfixed code; flag-on walk at 390x844 on the Dell is still needed after merge; live-again button alignment is walk-only.
## Phone QA
- Sizes checked: none, 390x844 not walked in this sandbox.
- Walked: no walk done in this sandbox (no prod-shaped data or flag-on session).
- Not verified: all six look fixes on a phone; Dell flag-on walk needed after merge.
