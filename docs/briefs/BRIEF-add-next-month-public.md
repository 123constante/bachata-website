# BRIEF: Add next month, Website slice C (the public course page numbers classes per month and folds the past)

Brief-version: 2
Size: 5 files, about 300 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/add-next-month-public, one PR. Push and report. Never merge or approve.
No switch (owner click 2026-12-17: undo = revert the PR). Plan source: plans/FEATURE-add-next-month.md. The page must be unchanged for a course with no added month (every block_no null).
Design: the owner-approved prototype, FROZEN, https://claude.ai/artifact/6EDqLzGyc7zAXajEBde4d3, the four cases under WHAT DANCERS SEE ("New month, new block", "Old link, no new block", "Block running", "Running + new block"). Build from the app's existing bento parts (BentoTile, WeeksLadderBlock rows); invent no new look.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every reader of `EventPageSnapshotOccurrence` that numbers or counts course dates (courseLadderModel.ts, WeeksLadderBlock.tsx, BentoPage.tsx line ~552, the next-date / hero tiles, the calendar, JSON-LD / SEO date lists), how `event_view_p5` shape snapshot_compat reaches them (useEventPageQuery.ts ~389), and every test that asserts "Week n" or "n-week course". Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`.

## Dependency
Admin slice "add-next-month-public-read" makes event_view_p5 return `block_no` (integer or null; null = block 1) on every element of `occurrences[]`. It may land after this PR. Build to read it as an OPTIONAL field: missing or null = block 1. Until it is on prod the page behaves exactly as today.

## What to build
1. Types (src/modules/event-page/types.ts) and the mapper that builds EventPageSnapshotOccurrence: carry `blockNo: number | null`.
2. courseLadderModel.ts: number per block. A cancelled night stays unnumbered and does not count (keep that rule). `weekNumber` restarts at 1 in each block; add `blockNo`, `blockSize` (non-cancelled count of the row's block) and group the rows into blocks. `weekCount` (the headline "N-week course") counts the CURRENT block only: the block of the next class, else the last block; the finished state is unchanged. Keep `declaredTotalSessions` behaviour.
3. WeeksLadderBlock.tsx and the public course page: wording per the prototype. Rows read "Class n of N" (N = the row's block size); the headline stays "N-week course" for the current block. Past classes fold into one line "Past classes (k)" that opens on tap and shows dimmed rows; the Coming rows list every upcoming class of every block in date order. A finished course with no new block shows the existing "Course finished" line. Do not change the next-class tile logic beyond using the new numbering. The fold must work with the keyboard (button, aria-expanded).
4. Dancers with a block-1 ticket are not shown as booked for block 2: find where a booked or going state is derived for a date and prove (test or reading) it is per occurrence; list the finding in the handover. Do NOT add ticket carry-over. Prove whether the month-1 whole-course ticket stays on sale for a course whose first date is past (read the ticket sale rules in code and the prod shapes read only) and write the answer in the handover; change nothing about money.
5. SEO: the canonical stays the same URL; the JSON-LD for a course lists the upcoming dates only (check what it lists today and say so).

## Tests
courseLadderModel matrix: no block; two blocks; block 2 running with block 1 done; cancelled night inside block 2; block 2 only partly in the future; a course whose first block has a cancelled last class; blockNo missing; 16 classes; the fold open and closed; keyboard open.

FAILURE LIST (tested): older payload without blockNo; one block all past; single class; cancelled class numbering; very long list (30 dates); a past class in block 2 while block 1 is also past.

Handover docs/handover/add-next-month-public.md with Verified / Not verified (you cannot walk).

## Files
- src/modules/event-page/types.ts and the mapper
- src/modules/event-page/bento/blocks/courseLadderModel.ts, WeeksLadderBlock.tsx, and their tests
- docs/handover/add-next-month-public.md

## What main lacks
- extends: EventPageSnapshotOccurrence has no blockNo; courseLadderModel numbers every date of the series in one run; the public course page has no Past fold and no "Class n of N". -- src/modules/event-page/bento/blocks/courseLadderModel.ts
