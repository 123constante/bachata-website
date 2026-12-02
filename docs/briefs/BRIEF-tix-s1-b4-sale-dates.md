# BRIEF: ticketing slice 1, B4a sale dates in the ticket editor

Brief-version: 2
Size: 5 files, 330 lines
Repo: bachata-website. Branch: claude/tix-s1-b4 (new PR off main, switch ticketEditorV3 stays OFF). Mockup: screen 2 ("Add sale dates", "Off - opens now, closes at the event") and screen 7 ("Sale dates 31 Dec to 5 Feb") of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx, ticketList.css, src/modules/organiser/p3/v2/TicketSheetV2.tsx (writeTicket, line 105-108 passes salesOpenAt/salesCloseAt through unchanged), src/modules/organiser/p3/tickets/TypeSheet.tsx lines 548-580 (v1 Sales open / close: wording, validation), src/modules/organiser/tickets/ticketModel.ts (isoToLondonInput, londonInputToIso, windowLine, isOwner, the 'invalid_sales_window' refusal text via reasonMessage), src/modules/organiser/p3/tickets3/ticketListModel.ts saleWindowText.

## What to build
0. FIRST update docs/briefs/INVENTORY-tix-s1-editor.md: re-check every sale-date field, state and option in the admin app (repo bachata-admin-11april; no ticket form there = write "none (admin app has no ticket form)", not a gap), v1 TypeSheet, TicketSheetV2 and the public buyer page (what a buyer sees before open / after close), each with file:line. Mark "Sales open" and "Sales close" covered when done. End with ONE coverage count line.
1. A collapsed row under "Cheaper early tickets" in the editor: title "Add sale dates", line "Off · opens now, closes at the event" (mockup). Tap opens two fields: "Sales open" and "Sales close", each a datetime-local input (London time) with a "Clear" text button; an empty field means open now / close at the event. Row stays collapsed and says "Off" while both are empty AND the ticket has no stored dates. A ticket with stored dates opens expanded, line "31 Dec to 5 Feb" style via windowLine words.
2. Save sends salesOpenAt / salesCloseAt (londonInputToIso) through writeTicket -> upsertTicketType instead of the stored values. Add `salesOpenAt?: string | null; salesCloseAt?: string | null` to writeTicket's argument (undefined = keep stored, null = clear). An untouched ticket still sends nothing: "dates changed" counts as a change only when the instants differ (sameInstant).
3. Validation before any write, typed input kept: close must be after open ("Sales close must be after sales open."); close in the past on a new ticket: "Sales close is in the past."; server 'invalid_sales_window' shows the same first line. Fields get aria-invalid + role="alert" line.
4. Owner only: a manager sees the row read-only with "The owner sets sale dates." (server refuses a manager changing the window: ticket_prices_owner_only_v1). Role comes from the same prop the payments card uses.
5. Sold tickets: dates stay editable (server allows). A ticket whose sale window is already closed shows the line "Sales closed 30 Nov" and the open/close fields stay editable so the owner can reopen.
6. Draft in useTicketDraft keeps typed dates across leaving to Stripe and back (extend the stored draft shape; an old stored draft without dates still restores).

## Mockup CSS (paste exact values; class names inside .tix3 in ticketList.css)
Row .tix3-sd (same look as the early-tickets row): border 1px solid #dcdcd6; border-radius 12px; padding 10px 12px; background #fff; margin 0 0 9px; title display block; font-weight 700; font-size 14px; line font-size 12px; color #62625c. Fields: min-height 44px; font-size 15px; border 1px solid #dcdcd6; border-radius 10px; padding 10px 12px; label font-size 12px; color #62625c. Clear button: min-height 44px; color #e8590c; font-weight 600; background none; border 0. Error line 12px #b3261e role="alert". px not rem.

## Situations
New ticket, existing no dates, existing with both, only open, only close, closed window, window not started, owner vs manager, cancelled/ended event (read-only), slow phone (Save disabled + aria-busy while saving), server refusal, typed input never lost, old draft without dates, DST edge dates (London 29 Mar / 25 Oct round trip).

## What main lacks
- editor passes the stored salesOpenAt/salesCloseAt through and has no sale-dates row -- grep: tix3-sd

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit: row, fields, validation, pass dates)
- src/modules/organiser/p3/tickets3/ticketList.css (edit)
- src/modules/organiser/p3/v2/TicketSheetV2.tsx (edit: writeTicket dates args only)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (edit: tests per situation above; new tests must fail without the change)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit)

## Rules
With the switch off nothing changes anywhere. Do not touch v1 or v2 sheet UI. Entities for punctuation in JSX (&mdash; &rsquo;; use &middot; for the dot). Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the tickets3 tests locally and make them pass before pushing. Do not merge. Push early. Per-date stock (screen 3) is NOT in this brief (B4b). PR body gets "## Verified on real data" (owner-side fills it) and "Phone QA".
