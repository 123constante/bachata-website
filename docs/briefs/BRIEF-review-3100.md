# Independent review r1: website PR #3100 (night page body: tags, hub, quiet links)

You are the reviewer, not the builder. Review head 21a22a4d1a6038671ef6a00001572f9b2b18348f: `git fetch origin main claude/ev-shell-w5b-night`, `git diff origin/main...origin/claude/ev-shell-w5b-night`.
Never run `gh api`. Change no source file. Push only `claude/review-3100-r1`.
The builder's brief: `git show origin/brief/ev-shell-w5b:docs/briefs/BRIEF-ev-shell-w5b-night.md`. Check the diff against every item in it.

This screen saves, so review deep: flag `organiserMatchEventPage` off must be unchanged; Done pressed twice while a save is in flight; typed input never lost on a save error; `canForwardItem` matches `WhenSheet.tsx`; NightHub gets `onOpenSold` and `online`; run the p3/v2 tests and tsc.

Size: 1 file, 120 lines

Output: one file `docs/review/3100-r1.md`. Title line names PR 3100 and `head 21a22a4d1a6038671ef6a00001572f9b2b18348f`; write the word "head" before no other commit sha. Exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, and `## Hard-tier: PASS` or `## Hard-tier: FAIL`. Each finding: file:line, severity, fix.
Save and push it, and end the last subject line with `[worker-done <ticket>]`.
