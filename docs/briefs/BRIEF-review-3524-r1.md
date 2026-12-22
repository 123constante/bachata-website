# BRIEF: independent review r1 of PR 3524 at head 3f404bb (Add next month: public course page numbers classes per block)
Brief-version: 2
Branch: claude/review-3524-r1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 50 lines
Design: none (review only; the screen was built from the frozen mockup https://claude.ai/artifact/6EDqLzGyc7zAXajEBde4d3)

## Goal
Review PR 123constante/bachata-website#3524 at head 3f404bb (full: 3f404bbe2a91ccf66da14a2e9845f15902ef46f5; git rev-parse origin/claude/add-next-month-public). It makes the public course page number "Class n of N" per month block and fold past classes. Built from docs/briefs/BRIEF-add-next-month-public.md on branch brief/add-next-month-public. The public read gains block_no in admin PR #3647 (not yet in prod): the page must behave EXACTLY as today when blockNo is missing or null.

## What main lacks
- Review file for PR 3524 -- grep: review3524r1marker

## Files
- docs/review/3524-r1.md (new)

## What to build
1. git diff origin/main...origin/claude/add-next-month-public. Read the brief.
2. Check: (a) with every blockNo null/missing, output equals main's for the same input (write a quick comparison run against main's courseLadderModel on the real shapes in the existing tests); (b) numbering restarts per block, cancelled nights unnumbered and not counted, headline counts the current block only; (c) fold is a real button with aria-expanded, dimmed rows, opens on tap; (d) other readers of EventPageSnapshotOccurrence (next-date tile, hero, JSON-LD, calendar) unchanged or intentionally changed and the handover says so; (e) the ticket/booked-state finding in the handover is true (read the code); (f) no money change; (g) texts match the brief, HTML entities in JSX, px sizes.
3. Mutate (rolled back, never push): make blockOf ignore blockNo and show which test goes red.
4. Run only: npx vitest run src/modules/event-page ; npx tsc --noEmit -p . (touched files only); node scripts/check-knip.mjs.

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Write the review file named under Files. First lines of the header MUST name "PR #3524" and "head 3f404bb". Then exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line (a BLOCK needs proof from current code or a run command), then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]".
