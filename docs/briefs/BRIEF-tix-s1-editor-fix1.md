# BRIEF: ticketing slice 1, B2 fix round 1 (review 2756-r1 FAIL)

Brief-version: 2
Size: 5 files, 150 lines (plus deleting HANDOVER-tix-s1-editor.md, 0 lines)
Repo: bachata-website. Branch: claude/tix-s1-editor (EXISTING PR #2756, push to it, no new PR). Review: docs/review/2756-r1.md on branch claude/review-2756-r1. Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx, TicketList.tsx, ticketList.css, v2/TicketSheetV2.tsx lines 200-240, v2/useTicketDraft.ts.

## What to fix
0. FIRST update INVENTORY.md (docs/briefs/INVENTORY-tix-s1-editor.md, already in the PR) BEFORE drawing or building: re-check every field, state and option of today's ticket form from the admin app, the current Website (v1 TypeSheet, TicketSheetV2) and the public buyer page, each with file:line, GAPs listed; add rows for the v1 TypeSheet, the admin ticket form (bachata-admin-11april) and the public ticket picker, each with file:line and marked covered / changed / dropped / GAP; end with an updated coverage count, ONE clean line "N items, N covered, N gaps". Docs only.
1. Draft loss (TicketEditor.tsx ~line 86): add `draft.save` to the draft-saving effect deps, as TicketSheetV2.tsx:217 does. Port the sheet's untouched-form re-derive effect (TicketSheetV2.tsx:218-234, soldWas, formOfType, sameSoldShape) so an untouched form follows new sales and Save does not raise SHAPE_CHANGED. Add tests: sales arrive mid-typing keeps the draft; untouched form + sales arrive = Save sends no error.
2. Copy: do NOT edit TicketSheetV2.tsx. In TicketEditor use editor-only strings, same meaning: SHAPE_CHANGED -> "...then tap Save ticket again."; EARLY_OFF_FIRST -> "Free tickets cannot have a cheaper early price. Turn Free off, or turn Cheaper early tickets off, then save." Test that no error string contains "Done" or "Cheaper first tickets".
3. Removed ticket still listed: filter `status === 'closed'` types out in TicketList.tsx (Loaded) as TicketsV2.tsx:201 does. Add a matrix row: closed ticket not listed.
4. Early bird styling inside .tix3 (ticketList.css, px only): `.tix3 .fld{min-height:44px;box-sizing:border-box;width:100%}`; `.tix3 .btn.sec{border:1px solid #dcdcd6;border-radius:12px;padding:11px;font-weight:600;min-height:44px;background:#fff;width:100%}`; `.tix3 .warn{font-size:12px;color:#7a4300;background:#fff4e5;border-radius:10px;padding:8px 10px}`; `.tix3 .grp{display:flex;flex-direction:column;gap:6px}`.
5. Nits to do: nav back with `{ replace: true, state }` and clear the notice after it shows; orgId undefined shows an error state (not skeleton forever); archived event read-only text uses eventLock() wording, not "This event is over"; remove docs/briefs/HANDOVER-tix-s1-editor.md from the PR.
6. Tests: add matrix assertions for the early-tier write (setEarlyBird after upsert) and failure restore (fetchManagedTypes + force write).

## What main lacks
- nothing new: fixes apply to code on branch claude/tix-s1-editor (PR #2756); main has no TicketEditor.tsx yet -- grep: TicketEditor

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx, TicketList.tsx, ticketList.css (edit)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (edit; put ALL new tests here, including the closed-ticket-not-listed row)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit); docs/briefs/HANDOVER-tix-s1-editor.md (delete)

## Rules
Do not touch v1/v2 files. px not rem. Entities for punctuation in JSX. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run tickets3 tests and consistency.matrix.test.tsx locally; make them pass before pushing. Do not merge. Push early.
