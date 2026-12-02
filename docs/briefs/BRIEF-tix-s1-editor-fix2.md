# BRIEF: ticketing slice 1, B2 fix round 2 (review 2756-r2 FAIL)

Brief-version: 2
Size: 3 files, 60 lines
Repo: bachata-website. Branch: claude/tix-s1-editor (EXISTING PR #2756, push to it, no new PR). Review: docs/review/2756-r2.md on branch claude/review-2756-r2. Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx, TicketEditor.tsx lines 80-110, ticketList.css.

## What to fix
0. FIRST update INVENTORY.md (docs/briefs/INVENTORY-tix-s1-editor.md, already in the PR) BEFORE drawing or building: re-check the admin app ticket form (grep C:/dev/bachata-admin-11april equivalent in the repo bachata-admin-11april for ticket create/edit UI), the current Website (v1 TypeSheet, TicketSheetV2) and the public buyer page, each with file:line. If the admin app has NO ticket form, change that row to "none (admin app has no ticket form)" and do not count it as a gap. Keep ONE clean updated coverage count line (N items, N covered, N gaps).
1. Draft test (ticketEditor.test.tsx): make it fail on code without `draft.save` in the effect deps. After typing a name and sales arriving (sold 0 -> more than 0), assert the stored draft's `base` changed, e.g. `JSON.parse(localStorage.getItem('tixdraft:s1:t1')!).base` contains `true`. Run it against the code with `draft.save` removed from the deps first and confirm it fails, then restore.
2. Untouched-form test: use a STARTED price step (e.g. `effectiveFrom: '2020-01-01T00:00:00Z', isLive: true, basePence: 800`) so SHAPE_CHANGED can really fire; assert Save sends no error when sales arrive on an untouched form. Confirm it fails without the ported re-derive effect, then restore.
3. Add the typed case: change the price, sales arrive, Save, expect the editor error containing "tap Save ticket again" and not containing "Done".
4. CSS (ticketList.css, px): the eb-add button ("Add an early bird price", class .btn.sec inside .tix3) gets `font:inherit;font-size:14px;color:#1a1a1a`.

## What main lacks
- nothing new: fixes apply to code on branch claude/tix-s1-editor (PR #2756); main has no TicketEditor.tsx yet -- grep: TicketEditor

## Files
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (edit)
- src/modules/organiser/p3/tickets3/ticketList.css (edit)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit)

## Rules
Do not touch TicketEditor.tsx logic, v1 or v2 files. px not rem. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run tickets3 tests locally and make them pass before pushing. Do not merge. Push early.
