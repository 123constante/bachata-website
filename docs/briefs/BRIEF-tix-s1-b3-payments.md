# BRIEF: ticketing slice 1, B3 payments card in the ticket editor

Brief-version: 2
Size: 5 files, 300 lines
Repo: bachata-website. Branch: claude/tix-s1-b3 (new PR off main, switch ticketEditorV3 stays OFF). Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx, ticketList.css, src/modules/organiser/p3/v2/TicketSheetV2.tsx (writeTicket, lines 54-135), src/modules/organiser/p3/tickets/data.ts (useStripe line 44, useStartOnboarding line 109), src/modules/organiser/tickets/ticketModel.ts (stripeStateOf, STRIPE_COPY, STRIPE_WAITING_REASON, PAYMENTS_WHERE, PAYOUTS_ASK_OWNER, canSetUpPayouts), src/modules/organiser/p3/tickets/TypeSheet.tsx lines 370-420 (v1 connect step, for wording and the return path).

## What to build
0. FIRST update INVENTORY.md (docs/briefs/INVENTORY-tix-s1-editor.md) BEFORE drawing or building: re-check every Stripe / connect field, state and option in the admin app (repo bachata-admin-11april; if it has no ticket form, write "none (admin app has no ticket form)" and do not count it as a gap), the current Website (v1 TypeSheet.tsx connect step, TicketSheetV2, TicketsV2) and the public buyer page, each with file:line. GAPs listed. End with ONE coverage count line (N items, N covered, N gaps).
1. Payments card, first thing in the editor body (above Name), shown when: the ticket is paid (Free off, price above 0, or a cheaper-early price above 0) AND the organiser's Stripe state is not 'connected' (useStripe(organiserId).state; while null/unknown show nothing and treat as unknown, see 4).
   - Owner (canSetUpPayouts(role)): title "Connect payments to sell this", line "Takes about 5 minutes. Your ticket is saved meanwhile.", button "Connect payments" (useStartOnboarding(organiserId, undefined, returnTo = this editor's path) so the person comes back to the editor).
   - state 'waiting': title "Stripe is checking your details", line STRIPE_WAITING_REASON, no button (or the OPEN_STRIPE_LABEL link as v1 does).
   - Not owner: title "Ask the owner to connect payments", line PAYOUTS_ASK_OWNER, no button.
   - Onboarding error: show reasonMessage in an alert line under the button (note from useStartOnboarding). switchedOff: card shows the same title with line "Payments are not available right now." and no button.
2. Saving with the card showing: a NEW paid ticket is saved but NOT put on sale. Add an optional `holdOnSale?: boolean` to writeTicket (TicketSheetV2.tsx): when true and no `a.type`, skip the setTicketStatus(id,'on_sale') call and return `{ ok: true, id, changed: true, draft: true }`. The editor passes holdOnSale = card is showing. Saved line under Save button while card shows: "Saved as Not on sale". After a save the success notice uses savedLine unchanged, except when holdOnSale it is "Saved. Not on sale until payments are connected." (new constant in the editor file, not in V2 copy).
3. An EXISTING ticket's status is never changed by this card (no put on sale, no pause). Free tickets never show the card.
4. Stripe unknown (query pending or failed): do not show the card, do not hold; the server (ticket_type_set_status_v1) still refuses a paid on-sale without Stripe, and writeTicket already surfaces that refusal as an error line, so nothing leaks. Add a test for this.

## Mockup CSS (paste exact values; class names inside .tix3 in ticketList.css)
Card .tix3-pay: background #fff4e5; color #7a4300; border 1px solid #f0c27a; border-radius 12px; padding 10px 12px; margin 0 0 9px. Title: display block; font-weight 700; font-size 14px. Line: font-size 12px; color inherit; margin-top 2px. Button .tix3-pay-btn: margin-top 8px; min-height 44px; width 100%; background #e8590c; color #fff; font-weight 700; font-size 15px; border 0; border-radius 12px; padding 13px; text-align center. Saved note under Save: font-size 12px; color #62625c; text-align center. Error line under button: 12px #b3261e role="alert". px not rem.

## Situations
Empty/new, existing paid ticket, free ticket (no card), cancelled/ended event (read-only, no card), owner vs manager, waiting, slow phone (Connect button disabled + aria-busy while busy), onboarding error, typed input never lost (draft untouched; leaving to Stripe keeps the typed draft via useTicketDraft).

## What main lacks
- editor exists on main from #2756; no holdOnSale and no payments card yet -- grep: holdOnSale

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit: card + pass holdOnSale)
- src/modules/organiser/p3/tickets3/ticketList.css (edit)
- src/modules/organiser/p3/v2/TicketSheetV2.tsx (edit: holdOnSale only)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx (edit: tests for each state above, incl. the writeTicket call not setting on_sale when holding, and owner/manager/waiting/unknown/free)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit: mark "Payments card / Stripe" and "Connect Stripe step" covered, keep ONE coverage count line)

## Rules
With the switch off nothing changes anywhere. Do not touch v1 or v2 sheet UI. Entities for punctuation in JSX (&mdash; &rsquo;). Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the tickets3 tests locally and make them pass before pushing; new tests must fail without the change. Do not merge. Push early. PR body gets "## Verified on real data" (the owner-side window fills it) and "Phone QA". Do not turn ticketEditorV3 on for anyone before the early-bird block and this card are walked at 390x844.
