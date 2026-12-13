# Brief: event page r7 A, last CSS gaps (flag organiserMatchEventPage)

Size: 5 files, 80 lines (4 CSS files plus INVENTORY.md).
Design: owner-approved frozen screens, exact values in `docs/briefs/ev-r5/spec/ev-<case>.json` (this branch).

## Inventory first
Before editing, write `docs/briefs/ev-r7/INVENTORY.md`: one line per selector below, the file:line, every component
that uses it, and every screen it styles. End with a coverage count (selectors covered of selectors listed; GAPs).

## Fixes (files under `src/modules/organiser/p3/`)
1. `v2/nightBody.css`: `.nb-root .nb-facts` margin `4px 0 0` to `margin: 0`.
2. `v2/nightBody.css`: `.nb-root .nb-tag` `margin-left:2px` to `margin-left:0`.
3. `v2/nightHub.css`: `.nh-av { display:inline-flex; flex:1; }`; `.nh-going b` weight 600; `.nh-chev`
   `margin-left:0; font-size:20px; line-height:27px`.
4. `v2/eventStatus.css`: add beside the other hardened rules (near the `.evs-p` one):
   `.ev2-sheet.evs-sheet .ev2-sheet-panel .ev2-sheet-body .evs-ask { font: 700 20px/27px 'Inter Variable', sans-serif; color: #1d0a03; text-align: center; margin: 14px 0 8px; }`
5. `v2/eventStatus.css`: `.evs-sheet .evs-ghost` add `line-height: 20.25px`.
6. `eventShell.css` (find it): `.evs-share` add `line-height: 20.25px`.

Selectors stay scoped so flag-off screens do not change. Change nothing else; no font change.
Run `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`, `npm run typecheck`.
PR body sections "## Verified on real data" and "## Phone QA", filled in.
