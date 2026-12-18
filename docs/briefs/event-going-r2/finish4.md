# Event page round 2, job 5: finish the last leftovers of PR #3486 (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Fix-of: #3486
Size: 4 files, ~120 lines (one screen, cannot be split)
Model: opus
Base: the branch head 3143c2608 (merge origin/main if it moved)
Design: docs/design/event-going-r2/mockup.md on branch brief/event-going-r2 (frozen)

Job 4 fixed review items 1-4, 6, 7, 9 and left the items below. All rules of the first brief, finish2.md and finish3.md apply (fetch origin brief/event-going-r2, show docs/briefs/event-going-r2/brief.md, finish2.md, finish3.md). Never run `gh api`. Never edit the screen-check comparer. Push after each fix with [skip preview]. Read docs/handover/event-going-r2.md "Left" first.

## Owner decisions already made (do not reopen)
Font stays Inter (exception written). Saving count matches the mockup (done). Accepted: dimmed cancelled tile, dialog close icon, link tiles, TICKETS line height.

## Inventory first
Before building, extend INVENTORY.md (not committed) from job 3/4: every field, state and option of the event page boxes and pop-ups from the admin app, the current Website and the public page, file:line cited, GAPs listed. End the job with a coverage count (staged cases of 30, items matched).

## Fix
1. everyone-sheet-23: every row sits 139px lower than spec (uniform). Find the real cause in EveryoneGrid.tsx (sheet top / max-height at 390x844; spec sheet top ~190). Fix it; `--case everyone-sheet-23` passes.
2. Stage the 4 ticket/guest cases: sold-out, not-on-sale-yet, choose-a-night, checking-tickets (env VITE_ENABLE_PUBLIC_TICKETING + VITE_ENABLE_EVENT_SHEET_BAR; answer the probe in bento/InSiteTicketProbe.tsx) and guest-tapped (preload's fake /auth/v1/user answers anonymous). full-page scrolls so the whole Who's going box is in the shot. A case you really cannot stage: leave failing and say exactly why.
3. Re-walk the share icon at 320/768/1280 (no cover, tap target 44px).
4. Full screen-check run on all cases; look at each case PNG next to the spec PNG yourself. Then knip, `npm run lint`, `npm run typecheck`, `npm run test:unit`. Fill PR #3486 body from docs/handover/event-going-r2-pr-body.md with final coverage count (target 30 of 30 staged).

## Done
Handover and pr-body updated. Delete docs/handover/event-going-r2.md when nothing is left. PARTIAL only if something is really left, with the exact next step. Head commit subject ends `[worker-done <ticket>]`.

## What main lacks
- changes: round 2 event page leftovers -- grep: unfinishedText(viewer.missing)

## Files
src/modules/event-page/bento/blocks/EveryoneGrid.tsx
scripts/screen-check.event-r2.cases.mjs
docs/handover/event-going-r2-pr-body.md
docs/handover/event-going-r2.md
