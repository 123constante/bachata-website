Branch: claude/review-3472-r1
Size: 1 file
Brief-version: 2

# Brief: review website PR #3472 (P491 "Set up my profile"), READ-ONLY, findings doc only

Repo 123constante/bachata-website. PR branch `claude/p491-setup-web`, head 01774d64fa6fe258c1b9b4a6371dfdd87e503332, against `main`. You did not build it. DEEP tier: saves and sign-in flows. No source or test edits, no DB write.

## What main lacks
- changes: a written independent review of PR #3472 -- grep: Review 3472-r1

## Files
docs/review/3472-r1.md

## Read
`git fetch origin claude/p491-setup-web main` then `git diff origin/main...origin/claude/p491-setup-web`. Never `gh api`. Rules: `docs/design/setup-profile/SPEC.md` and `INVENTORY.md` on the branch. The database function is `setup_my_dancer_profile_v1` (admin repo, already live): read its contract from the client wrapper and SPEC.

## Judge
1. No duplicate or wrong profile: a merged profile, or a live profile that matches, is never brought back or duplicated; only the person's own hidden profile is restored; nothing is restored without the person tapping.
2. Every entry point that showed "no dancer profile" (app, onboarding, organiser set-up, team invite, class join, raffle win, finish-profile) reaches the setup card and returns to a safe same-site path. Look for open redirects and dead ends.
3. Saves: typed input is never lost on any error; double tap; offline; expired session; each refusal code has a way on.
4. Accounts with a normal profile behave exactly as on main.
5. No top navigation during setup screens.
6. Photo upload and circle crop guard.
7. Guard changes: `scripts/dancer-area-isolation-allowlist.json` additions are needed and no wider than that; edited tests still test something.
8. PR body "Verified on real data" and "Phone QA" are truthful; say if missing.
Run the branch's own tests for the changed files plus one input the builder did not use.

## Output
Every blocking finding needs proof: a current code line or a command you ran with its output. Doc starts `# Review 3472-r1: setup my profile (PR #3472, head 01774d6)`, includes the line `Reviewed head 01774d64fa6fe258c1b9b4a6371dfdd87e503332.`, then `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: FAIL`, every file read, findings ranked (file:line, failing input, exact fix), and "Not reviewed". Add `## Hard-tier: PASS` only if PASS and you read the whole diff.

## Done =
Push `claude/review-3472-r1` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
