# ev-b3 O1 fix1: organiser box line spacing

Size: 1 files, 5 lines. PR #3136, branch `claude/ev-b3-o1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main claude/review-3136-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3136-r1:docs/review/3136-r1.md`. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/OrgSheet.tsx`.
1. Finding 1: the "comes off" line at `v2/OrgSheet.tsx:108` uses `className="org-note"` instead of `org-why org-plain`. Nothing else.

## Done when
Organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.
