# BRIEF: ticketing slice 1, B5 promo codes inside the v3 ticket editor

Brief-version: 2
Size: 4 files, 260 lines
Mockup: none of the 10 screens draws promo codes. Placement follows mockup screen 2 (cards under the form, `.tix3-card` look). The promo list and sheet are the EXISTING v1 PromoSection reused as is (no new look, no new copy). Owner may ask for a restyle later.
Repo: bachata-website. Branch: claude/tix-s1-b5 (new PR off main, switch ticketEditorV3 stays OFF). Brief branch: brief/tix-s1-b5-promo.
Read first: src/modules/organiser/p3/tickets/promo/PromoSection.tsx (props: organiserId, seriesId, onSay, onAlert; lazy chunk; portals its sheet into `.p3-scrim` parent or nearest `.p3-theme`), promoModel.ts, promoApi.ts, src/modules/organiser/p3/tickets/TicketsEntry.tsx:74-75,159-165,505-515 (how v1 mounts it), src/modules/organiser/p3/tickets3/TicketEditor.tsx (PerDate at ~103, form end ~363-368), ticketList.css, tickets3/__tests__/perDate.matrix.test.tsx (test style), docs/briefs/INVENTORY-tix-s1-editor.md.

## Facts (checked on origin/main and prod, counts only, 2026-12-03)
- Backend is DONE and unchanged: table ticket_promo_codes (per EVENT SERIES, not per ticket), RPCs ticket_promo_list_v1, ticket_promo_create_v1, ticket_promo_update_v1 (admin PR #1125); buyer side ticket_promo_preview_v2 + checkout apply the code. Do NOT touch any of it.
- Website already has the whole promo UI for the v1 Tickets sheet: p3/tickets/promo/PromoSection.tsx (list, state tags On/Turned off/Ended/Used up, create/edit sheet, locked-after-use, server refusals in words). It is a series-level list. v3 editor has none of it.
- Prod: 1 promo code exists (1 series, percent, no limit, with an end date, 0 paid orders carry it). Paid-ticket checkout is proven by real orders; a real promo ORDER is not proven yet (plan: "paid checkout only after I prove a real promo order works") - that walk is the lead's, not this PR.
- Codes belong to the event, so one list is shown under any saved ticket of that event; never in the New ticket page.

## What to build
0. FIRST update the INVENTORY.md for this slice, docs/briefs/INVENTORY-tix-s1-editor.md, BEFORE building: add a "B5 re-check: Promo codes" block listing every promo field, state and option from the admin app (repo bachata-admin-11april; no ticket form there = write "none (admin app has no ticket form)", not a gap), the current Website (v1 PromoSection create/edit/turn off/limit/end date, locked-after-use, owner vs manager refusals, free ticket, one-off event, ended event) and the public buyer page (apply box in TicketPickerB1 / checkout, buyer side not edited), each with file:line. Mark each covered or GAP (a GAP is listed, not hidden). End with ONE coverage count line (count the lines you add; do not copy an old count).
1. In TicketEditor.tsx add a lazy section (lazyWithRetry same as TicketsEntry.tsx:75, import path ../tickets/promo/PromoSection) rendered in TicketEditorForm right after the per-date block and before the Save button area, ONLY when: not a new ticket, `p.type` exists, not free (the stored ticket's price > 0; a free ticket cannot take a code), not `p.readOnly`. Wrap it:
   `<section className="tix3-promo" data-testid="t-promo"><h2 className="tix3-promo-h">Promo codes</h2><p className="tix3-hint">Codes work on every paid ticket of this event.</p><Suspense fallback={<div className="tix3-card tix3-skel" aria-busy="true" data-testid="t-promo-loading" />}><PromoSection organiserId={p.organiserId} seriesId={p.seriesId} onSay={say} onAlert={alert} /></Suspense></section>`
   - `say` / `alert`: the editor has no toast. Add two small pieces of state in TicketEditorForm: `promoNote` (string | null) shown as `<p className="tix3-saved-note" role="status" data-testid="t-promo-note">` under the section, and `promoAlert` shown as `<p className="tix3-err" role="alert" data-testid="t-promo-alert">`. `onSay` sets promoNote, `onAlert` sets promoAlert; each replaced by the next message, never cleared by typing in the ticket form.
   - The section never touches ticket form state, draft or save: typing in Name/Price/How many is kept when a code is saved or fails; saving an untouched ticket still sends nothing.
2. ticketList.css: add `.tix3-promo` (display flex; flex-direction column; gap 9px; margin 0 0 9px) and `.tix3-promo-h` (font-size 14px; font-weight 700; margin 0), same values as the per-date section. Nothing else changed. If PromoSection's sheet renders unstyled inside `.tix3` (it needs a `.p3-theme` ancestor, see anchor() in PromoSection.tsx), state it in the PR body as a finding with a screenshot description; do NOT restyle PromoSection.
3. Same for owner and manager (the server answers who may change a code; the section shows the refusal words from REASON_COPY).

## Situations (each is a test, tickets3/__tests__/promo.matrix.test.tsx, new)
- Shown: saved paid ticket, event live -> t-promo present with heading and hint; PromoSection mounted with the editor's organiserId and seriesId (mock the module, assert props).
- Not shown: new ticket page; free ticket; readOnly (ended event); switch off (route not reachable, existing test covers).
- Empty (event has no codes): PromoSection's own empty state is reachable and says what to do (assert it renders, mocked list []).
- Lots: list of 100+ codes does not break layout at 390 (render 120 mocked codes, no horizontal overflow class, page still shows Save button).
- Slow phone: Suspense fallback t-promo-loading shows while the chunk loads; ticket form usable meanwhile; typed name/price kept when the chunk arrives or fails to load.
- Failure: chunk load fails -> section shows a retry line, rest of editor works (lazyWithRetry behaviour; assert no crash).
- onSay("X turned off...") -> t-promo-note shows it; onAlert("...") -> t-promo-alert shows it; typing in Name after does not clear either.
- Typed input never lost: type a name, trigger promo create error, name still typed; Save sends only the changed ticket keys; untouched save sends no command.
- Manager: same section; a not_authorised refusal shows REASON_COPY.not_authorised, no money anywhere in the section beyond existing promo words.
- Consistency: no short weekday or month names in the new text (G1 in consistency.matrix.test.tsx; run it).
- Accessibility: section has a heading; note is role=status, alert is role=alert; no new buttons added by this PR.
Failure list: promo list read error (PromoSection owns its words), sign-in ended (SIGNED_OUT), still saving (STILL_SAVING), locked_after_use. All stay as PromoSection already handles them; this PR only mounts.

## What main lacks
- the v3 ticket editor has no promo codes section -- grep: t-promo

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit: lazy import, state, section, ~35 lines)
- src/modules/organiser/p3/tickets3/ticketList.css (edit: 2 classes, ~4 lines)
- src/modules/organiser/p3/tickets3/__tests__/promo.matrix.test.tsx (new, ~170 lines; must fail on main because t-promo does not exist)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit: B5 block)

## Rules
No new RPC, no migration, no change to PromoSection/promoModel/promoApi or any buyer file. No new look. With the switch off nothing changes anywhere. Run every CI step that applies (lint chain, unit, check:images AUDIT_STRICT=1, consistency.matrix G1) before pushing. PR body from the template with a "Verified on real data" block (honest "Not verified": no real promo ORDER, not walked at 390x844 on a phone).
