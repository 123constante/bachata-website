# BRIEF: ticketing slice 1, B2 of 6: the ticket editor page (name, price, how many, cheaper early tickets)

Brief-version: 2
Size: 5 files, 380 lines
Repo: bachata-website. Branch: claude/tix-s1-editor (new PR, from origin/main which has B1 merged, website#2753). Design: mockup screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG (values pasted below). Research notes summary below.
Read first (all under src/modules/organiser/p3/): v2/TicketSheetV2.tsx (REUSE), v2/TicketsV2.tsx lines 195-225 and 495-520 (sold counts, managed row, refresh), tickets3/TicketList.tsx (B1 list + stub), tickets/data.ts (hooks, ticketKeys), shell/P3Routes.tsx:115-125.

## What to build
0. Write INVENTORY.md first (docs/briefs/INVENTORY-tix-s1-editor.md), BEFORE building: every field, state and option of today's ticket form (the v2 sheet and the v1 TypeSheet), the admin app, and the public page, each with file:line; mark each covered / changed / dropped on purpose / GAP (later briefs: B3 payments card, B4 sale dates + per-date stock, B5 promo codes, B6 admin banner; per-date prices, course kind and festival passes stay on v1). End with a coverage count that adds up. Add it to the PR.
1. New page `TicketEditor` (tickets3/TicketEditor.tsx), routes `events/:seriesId/tickets/new` and `events/:seriesId/tickets/:ticketId`, ONLY while switch ticketEditorV3 is on (exists, off in prod; do not turn it on). Replace the Coming soon stub route and delete TicketListSoon. The list's "Add a ticket" goes to `.../tickets/new`, a card tap to `.../tickets/<id>` (TicketList.tsx: onOpen gets the id). One page, not a sheet. Fields in order: Name (text), Free (switch), Price (hidden when Free), Cheaper early tickets (count tier behind flags.ticketEarlyBird plus date early birds via EarlyBirds.tsx, shown exactly when the sheet shows them), How many (number), big "Save ticket". An existing ticket also shows the sold line and "Remove ticket" (disabled with a reason when sold > 0 or the sales count is unknown, as the sheet does).
2. REUSE the sheet's logic, never copy it: import writeTicket, formOfType, sameSoldShape, savedLine, EARLY_OFF_FIRST, SHAPE_CHANGED from v2/TicketSheetV2.tsx (already exported; do not edit that file) and the early helpers from tickets/priceSteps. Same validation order and error words as the sheet's done(): quantity, below busiest night, early invalid, free + saved early tier, shape changed. Same write order (upsert, steps, early, status), same "new ticket stays draft until the event is live" rule, same failure handling (failed save restores the old ticket via fetchManagedTypes + writeTicket force:true, or closes the half-made new row). Typed input is never lost: useTicketDraft exactly as the sheet (same key and shape); clear it on a successful save and on Remove; on every error the typed values stay. After a save: invalidate ticketKeys.all as TicketsV2 does, go back to the list showing a one-line savedLine / "Removed" (router state, no new store). Undo not required.
3. States and tests. States: loading skeleton, load error with Retry, ticket id not found ("This ticket no longer exists" + back), ended or cancelled-whole-event (read-only: fields disabled, no Save/Remove, one sentence why), manager (can edit, counts only, no revenue), recurring series-wide ticket (label "How many" + hint "per date"; full per-date table is B4), slow phone (Save busy, second tap ignored), stale write (the sheet's error text, no crash). Tests in tickets3/__tests__/ticketEditor.test.tsx: table-driven matrix (new / existing unsold / sold / free / early tier / date early birds / draft series / live series / ended / manager / not found / load error) asserting fields, disabled states and the call made to writeTicket (mock the API layer, not writeTicket); a restored-draft test; a save-error-keeps-input test; one route test (switch off: old routes and TicketsV2 unchanged; switch on: `tickets/new` renders the editor, not Coming soon).

## Exact CSS (mockup screen 2; use px, NOT rem: the public site html font-size is ~13.5px on phones)
Reuse the B1 classes in ticketList.css for the top bar, cards and big button (add the few new ones to that file, prefix `.tix3-`). Values:
Top bar: padding 12px 14px, border-bottom 1px solid #dcdcd6; title 16px/700; subtitle 12px #62625c weight 400 (title "New ticket" or "Edit ticket", subtitle the series name). Back link 44px tall, as B1.
Body: padding 12px 14px, flex column, gap 9px.
Field row: border 1px solid #dcdcd6, border-radius 10px, padding 10px 12px, background #fff, display flex, justify-content space-between, align-items center; label span colour #62625c; the value is the real input, right aligned, no own border, font 16px (stops phone zoom), colour #1a1a1a. Row min tap height 44px.
Option card ("Cheaper early tickets"): border 1px solid #dcdcd6, radius 12px, padding 10px 12px, background #fff; title bold; detail 12px #62625c ("Off · tap to add" / the early line when on).
Big button "Save ticket": background #e8590c, colour #fff, weight 700, centred, radius 12px, padding 13px, font 15px, margin-top auto, min height 44px. Disabled: opacity .5.
Remove button: border 1px solid #dcdcd6, radius 12px, padding 11px, weight 600, colour #b3261e, centred.
Error line: 12px #b3261e under the field row it belongs to, role="alert". Hint line: 12px #62625c.
Light only, plain white. Dashboard-look rules apply (.claude/rules/dashboard-look.md): one job, one big button.

## What main lacks
- new: ticket editor page and its routes events/:seriesId/tickets/new and events/:seriesId/tickets/:ticketId -- grep: TicketEditor
- extends: the list's card tap and Add a ticket reach a real editor (today both go to the Coming soon stub) -- grep: TicketListSoon

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (new)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (new)
- src/modules/organiser/p3/tickets3/TicketList.tsx (edit: onOpen id, Add goes to new, delete TicketListSoon, show the saved line)
- src/modules/organiser/p3/tickets3/ticketList.css (edit: new .tix3- classes)
- src/modules/organiser/p3/shell/P3Routes.tsx (edit: two routes, switch on only)

## Rules
Do not remove or restyle v1/v2. With the switch off nothing changes anywhere. Keep the diff under 400 lines total. No raw non-ASCII punctuation in JSX (entities). Files over 2 KB via scripts/safe-edit.py / safe-write.py. Carry-over from review 2753-r2: a ticket on a cancelled date reads Ended but its card is tappable: the editor must open it and let the organiser change it (not read-only) unless the whole event is ended. PR body from template with "## Verified on real data" (shape survey counts only: ticket status x free/paid x early tier x recurring/one-off across prod) and an honest "Not verified". The worker cannot run gh: the owner-side window fills the PR body. Do not merge. Push early. Add to the PR body the line: "Do not turn ticketEditorV3 on for anyone before B3 (payments card)."
