# BRIEF: ticketing slice 1, B3 fix round 1 (review 2761-r1 FAIL)

Brief-version: 2
Size: 3 files, 80 lines
Repo: bachata-website. Branch: claude/tix-s1-b3 (EXISTING PR #2761, push to it, no new PR). Review: docs/review/2761-r1.md on branch claude/review-2761-r1 (verdict text: C:/tmp/review-2761-r1.md summary below). Mockup: payments screen of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx (holdOnSale call site, PAY_* copy), src/modules/organiser/p3/v2/TicketSheetV2.tsx writeTicket lines 120-135, src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx.

## What to fix
0. FIRST update INVENTORY.md (docs/briefs/INVENTORY-tix-s1-editor.md, already in the PR) BEFORE drawing or building: re-check the admin app ticket form (none: admin app has no ticket form, not a gap), the current Website (v1 TypeSheet, TicketSheetV2) and the public buyer page, each with file:line, add the "live event, payments not connected" row, list GAPs, and keep ONE clean updated coverage count line (N items, N covered, N gaps).
1. RED: a held ticket on an ALREADY-LIVE event is saved as draft and nothing ever puts it on sale after Stripe connects (go-live trigger only fires draft->live; webhook does not touch tickets; only the old Tickets screen can publish drafts and it is unreachable with ticketEditorV3 on). Yet the notice says "Saved. Not on sale until payments are connected." Fix: hold (save as Not on sale, current copy) ONLY when the event is NOT live (seriesLive false), where "goes on sale when the event goes live" is true. On a LIVE event with the payments card showing and a NEW paid ticket: Save is blocked before any write, the editor shows an error "Connect payments first, then save this ticket." (export a const PAY_BLOCK_LIVE), typed input kept, nothing written. Free tickets are not affected if the card logic already exempts them; keep existing behaviour for them. Remove holdOnSale from writeTicket if it becomes unused, else keep it for the not-live case only (writeTicket already drafts when !seriesLive, so check whether holdOnSale is now redundant; if so delete it and its test, and say so in HANDOVER).
2. Tests: live event + not connected + new paid ticket => Save writes nothing, shows PAY_BLOCK_LIVE, typed name/price still in the fields. Not-live event => still saved as draft with the hold notice. Run the new tests against the unfixed code first and confirm they fail.
3. Nit: remove the unused OPEN_STRIPE_LABEL import in TicketEditor.tsx.
4. Nit: partly-set-up Stripe (details submitted/pending, not fully connected) shows title "Finish connecting payments" instead of "Connect payments to sell this" if that state is distinguishable from the existing useStripe data; skip if not, and say so in HANDOVER.

## What main lacks
- nothing new: fixes apply to code on branch claude/tix-s1-b3 (PR #2761); main lacks the payments card -- grep: tix3-pay

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (edit)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit)
(+ src/modules/organiser/p3/v2/TicketSheetV2.tsx only if holdOnSale is removed)

## Rules
No raw unicode punctuation in JSX (entities). px not rem. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run tickets3 tests locally and make them pass before pushing. Do not merge. Push early. Update HANDOVER-tix-s1-b3.md.
