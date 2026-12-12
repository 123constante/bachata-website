# BRIEF: Home quiet rows, spacing fix (Look D)

Repo: Website. Base: `main`. Branch: `claude/home-quiet-align`. One PR.
Size: 3 files, 30 lines

Behind the existing flag `VITE_ENABLE_HOME_QUIET` (off). CSS only, no TSX change.

## Why
Live compare against the frozen mockup "Look D": the chat row is 16px wider than the rate row on each
side, there is no gap between the two rows (mockup 14px), and the gap ticket to rate row is 12px
(mockup 14px). Words, type and colours already match: change nothing else.

## Inventory first
Before editing, write `docs/handover/home-quiet-align-INVENTORY.md`: every state of the two rows (rate;
chat not joined, waiting, open, join failed, closed, other-nights strip) with the `file:line` that
renders it, GAPs listed. This spacing change adds no field or option (admin app and public page do not
show these rows). End with a coverage count.

## Changes
1. `src/modules/dancer-app/screens/nights/partyQuietRow.css`: in the first `.pq` rule, `margin:0`
   becomes `margin:14px 16px 0`.
2. `src/modules/dancer-app/screens/home/rateQuiet.css`: add
   `.dancer-app[data-look="poster"] .rl:has(>.rq){margin-top:14px}`
   Do NOT edit `screens/nights/rateList.css` (Nights must not change).

## Rules
- Only those two CSS files plus the inventory note. Any note goes in `docs/handover/`, never `docs/briefs/`
  (the dancer-area-isolation check fails otherwise).
- Run the CI steps that apply to the PR before opening it.
- PR body from the repo template, with "Verified on real data" (CSS only; say what was not verified).
