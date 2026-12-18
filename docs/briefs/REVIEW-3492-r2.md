# Independent quick review r2: Website PR #3492 at head e07f8df0d (fetch for the full sha)
Repo 123constante/bachata-website. Read-only. Branch claude/going-faces-a-calendar. Round 2: check ONLY that the r1 block and nit 1 are fixed. Read docs/review/3492-r1.md on branch claude/review-3492-r1 (git fetch origin claude/review-3492-r1).
Size: 2 files, 4 lines
Design: none (removal only)
Head: git fetch origin claude/going-faces-a-calendar; sha must start with e07f8df0d.
Check (prove with a command): (1) calendarNoGoing.test.tsx now uses /going/i and passes; re-run the r1 mutation (add a going chip text after the venue in CalendarListView.tsx) and show all 3 cases FAIL, then revert. (2) allowlist JSON valid, no goingCountSwitch entry left, node scripts/check-dancer-area-isolation.mjs OK. (3) git diff 64e626f6a HEAD touches only those 2 files.
Output: review doc docs/review/3492-r2.md on your own claude/review-* branch with first line "# Review PR #3492 r2, head <full 40-hex sha>" and heading lines `## Verdict: PASS` (or PASS WITH NITS or BLOCK) and `## Hard-tier: PASS|FAIL`. Never merge or approve; no code changes.
