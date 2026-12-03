# INVENTORY: ticket editor (tix s1 B2)

Source: `v2/TicketSheetV2.tsx` (the v2 sheet; logic reused, not copied). Fix round 1 adds the v1 TypeSheet and the public picker below, each with file:line. The admin repo (bachata-admin-11april) is not attached to this cloud session, so its rows are GAP (not read).

| Field / state / option (v2 sheet) | Sheet line area | New editor |
|---|---|---|
| Name text (blank saves as "Ticket") | t-name input | covered (Name) |
| Free switch | t-free | covered (Free) |
| Price (hidden when free; "after early bird" label with date birds) | t-price | covered |
| "New price counts from now on" hint when sold | t-price-from-now | covered |
| Cheaper first tickets (count tier, flag ticketEarlyBird, not with date birds / free) | t-early, t-early-price, t-early-count | covered, as an option card |
| Date early birds (EarlyBirds.tsx) | eb | covered (same component, same rule) |
| How many | t-qty | covered ("How many"; "per date" hint on a series-wide recurring ticket) |
| Busiest-night hint | t-busiest | covered |
| Sold line with money | t-sold | changed: counts only, no revenue (list is counts-only too) |
| Remove (disabled when sold or count unknown, with reason) | t-remove | covered |
| Validation order + error words, shape-changed, early-off-first | done() | covered (same order) |
| Write order, new-ticket-stays-draft, failure restore | writeTicket / done() | covered (reused) |
| Typed draft on the phone | useTicketDraft | covered (same key and shape) |
| Undo toast | onDone undo | dropped on purpose (brief: not required) |
| Per-date price table, per-date stock | v1 | GAP: B4 |
| Sale open / close dates | v1, writeTicket keeps stored values | covered (B4a: `tix3-sd` row, `TicketEditor.tsx`; writeTicket salesOpenAt/salesCloseAt) |
| Payments card / Stripe | TicketsV2 | covered (B3: `tix3-pay` card, `TicketEditor.tsx`) |
| Promo codes | tickets/promo | GAP: B5 |
| Admin banner | admin app | GAP: B6 |
| Course kind, festival passes, per-date prices | v1 | stays on v1 |


## Added in fix round 1 (file:line)

| Field / state / option | Where | New editor |
|---|---|---|
| Kind: night or course chips | v1 `p3/tickets/TypeSheet.tsx:454-457` | stays on v1 |
| Course start / end dates | TypeSheet.tsx:462-466 | stays on v1 |
| Name | TypeSheet.tsx:472 | covered |
| Price | TypeSheet.tsx:476 | covered |
| Cheaper early tickets switch, price, count | TypeSheet.tsx:490-498 | covered |
| Date early birds | TypeSheet.tsx (price steps) | covered (EarlyBirds) |
| Places | TypeSheet.tsx:544 | covered ("How many") |
| Sales open (chips + London time) | TypeSheet.tsx:548-555 | covered (B4a: datetime-local + Clear; empty = open now) |
| Sales close (chips + London time) | TypeSheet.tsx:562-572 | covered (B4a: datetime-local + Clear; empty = closes at the event) |
| Put on sale / Selling switch, draft wording | TypeSheet.tsx:292-293, 409 | changed: list shows the four status words, editor keeps series state |
| Connect Stripe step | TypeSheet.tsx:378-399 (connect: Connect button, waiting line, Open Stripe link, start error) | covered (B3: card, Connect payments, waiting, ask-owner, error, switched off; return path = this editor). Open Stripe link not repeated (waiting shows no button) |
| Course presets | TypeSheet.tsx:183 | stays on v1 |
| Public picker: quantity per type, max per order | `tickets/TicketPickerB1.tsx:13` (MAX_PER_ORDER) | not editable here (buyer side, no setting) |
| Public picker: early bird rows and early-ran-out copy | TicketPickerB1.tsx:17,137 | covered (the early tier the editor writes) |
| Public picker: promo box | TicketPickerB1.tsx:33,101-128 | GAP: B5 (promo codes) |
| Admin ticket form (bachata-admin-11april) | not read: repo not attached | GAP: not read |

## Fix round 2 re-check (file:line)

| Surface | Where | Result |
|---|---|---|
| Website v2 sheet (name, free, price, early, qty, busiest, sold, remove) | `p3/v2/TicketSheetV2.tsx:317-355` | all covered as above |
| Website v1 TypeSheet | `p3/tickets/TypeSheet.tsx:454-572` | rows above unchanged |
| Public buyer page | `modules/tickets/TicketPickerB1.tsx:101-102` (promo box) | promo GAP: B5, rest as above |
| Admin app ticket form (bachata-admin-11april) | not read: `add_repo` was refused (no access from this session, 2 Dec) | GAP: not read. Not claimed as "none" because it could not be checked |

## Fix round 3 re-check (2 Dec, file:line)

| Surface | Where | Result |
|---|---|---|
| Admin app ticket form (bachata-admin-11april) | no ticket form exists in the admin app (owner brief) | none: not a gap |
| Website v1 TypeSheet | `p3/tickets/TypeSheet.tsx:454-572` | unchanged |
| Website v2 sheet | `p3/v2/TicketSheetV2.tsx` writeTicket | holdOnSale removed (redundant: `!seriesLive` already drafts) |
| Public buyer page | `modules/tickets/TicketPickerB1.tsx:101-102` | promo GAP: B5, rest unchanged |
| NEW: live event, payments not connected, new paid ticket | `tickets3/TicketEditor.tsx` (blockLive, PAY_BLOCK_LIVE) | covered: Save blocked before any write, typed input kept |
| NEW: not-live event, payments not connected | same (holdNew) | covered: saved as Not on sale, goes on sale with the event |
| NEW: Stripe started, not finished | same (PAY_TITLE_FINISH) | covered |

## B4a re-check (2 Dec, file:line)

| Surface | Where | Result |
|---|---|---|
| Admin app ticket form (bachata-admin-11april) | none (admin app has no ticket form) | none: not a gap |
| v1 TypeSheet sales open / close, validation | `p3/tickets/TypeSheet.tsx:548-572` | covered |
| v2 sheet `writeTicket` passes dates | `p3/v2/TicketSheetV2.tsx` upsert call (now takes salesOpenAt/salesCloseAt args) | covered |
| Public buyer page before open / after close | `modules/tickets/TicketPickerB1.tsx` (not edited; buyer side has no setting) | not editable here |
| Closed window line, owner-only, manager read-only | `TicketEditor.tsx` (saleDatesLine, SD_OWNER_ONLY) | covered |

37 items, 25 covered, 5 gaps

## B4b re-check: Per-date stock (2 Dec, file:line)

| Surface | Where | Result |
|---|---|---|
| Admin app per-date stock field | none (admin app has no ticket form) | none: not a gap |
| v1 TypeSheet per-date stock | `p3/tickets/TypeSheet.tsx:205-209` (one capacity field, no per-date) | none: not a gap |
| TicketsV2 per-date sold count | `p3/v2/TicketsV2.tsx:46,114,209-211` (night absent = 0) | covered: same rule in `perDateRows` |
| Public buyer page, sold-out night of a recurring event | `modules/tickets/TicketPickerB1.tsx` (buyer side, not edited) | not editable here |
| per-date sold/left (read-only) | `tickets3/TicketEditor.tsx` (PerDate), `ticketListModel.ts` (perDateRows) | covered |
| per-date stock override ("Change stock for one date") | reserved for the owner | NOT covered |

43 items, 27 covered, 6 gaps

## B5 re-check: Promo codes (3 Dec, file:line)

| Surface | Where | Result |
|---|---|---|
| Admin app promo or ticket form (bachata-admin-11april) | none (admin app has no ticket form) | none: not a gap |
| v1 promo list, create, edit | `p3/tickets/promo/PromoSection.tsx:48-130` | covered: same component mounted in the v3 editor |
| Turn off / on, limit, end date | `p3/tickets/promo/PromoSection.tsx` (SWITCH_WORDS, usesLine, expiryLine in `promoModel.ts`) | covered |
| Locked after use (discount cannot change) | `promoModel.ts:91-99` (isLocked, LOCKED_WHY) | covered |
| Owner vs manager refusal in words | `promoModel.ts:118-130` (REASON_COPY, reasonCopy) | covered: the server decides, the section shows the words |
| Free ticket cannot take a code | `tickets3/TicketEditor.tsx` (section hidden when price is 0) | covered |
| One-off event | same list, codes belong to the event series | covered |
| Ended event | `tickets3/TicketEditor.tsx` (section hidden when readOnly) | covered |
| New ticket page | `tickets3/TicketEditor.tsx` (section hidden when new) | covered |
| Promo toast and alert | `tickets3/TicketEditor.tsx` (t-promo-note, t-promo-alert) | covered |
| Public buyer apply box | `modules/tickets/TicketPickerB1.tsx:101,10-11` (buyer side, not edited) | not editable here |
| A real promo ORDER proven | none yet (0 paid orders carry a code) | GAP |

B5: 12 items, 10 covered, 1 gap

## B6 re-check: Admin banner and audit (3 Dec, file:line)

| Surface | Where | Result |
|---|---|---|
| Admin app admin banner (bachata-admin-11april) | none (admin app has no ticket form) | none: not a gap |
| Admin app audit writes | none (admin app has no ticket form) | none: not a gap |
| v1 TicketsEntry admin cue | `p3/tickets/TicketsEntry.tsx:89` (no useIsAdmin) | none: not a gap |
| v1 TicketsEntry audit call | `p3/tickets/TicketsEntry.tsx:89` (no ticket_audit_write_v1) | GAP: v1/v2 editors not audited |
| v2 TicketSheetV2 admin cue | `p3/v2/TicketSheetV2.tsx:71` (writeTicket, no cue) | none: not a gap |
| v2 TicketSheetV2 audit call | `p3/v2/TicketSheetV2.tsx:71` (writeTicket, no audit) | GAP: v1/v2 editors not audited |
| Public buyer page admin cue and audit | `modules/tickets/TicketPickerB1.tsx` (buyer side, not edited) | none: not a gap |
| v3 admin banner (admin, no seat) | `tickets3/TicketEditor.tsx` (AdminBanner), `ticketList.css` (.tix3-admin) | covered |
| v3 no banner for owner, manager, admin with a seat, pending or failed admin check | `tickets3/TicketEditor.tsx` (showAdmin) | covered |
| v3 organiser name in the banner | `TicketEditor.tsx` (Loaded: home organisers; an admin with no seat has none) | covered: fallback wording |
| v3 audit after save: create, edit, price | `tickets3/ticketAudit.ts`, `TicketEditor.tsx` (save) | covered |
| v3 audit never blocks or shows | `ticketAudit.ts` (best effort, warn only) | covered |
| list status change not audited | `tickets3/TicketList.tsx` (follow-up B6b) | GAP |

B6: 13 items, 5 covered, 3 gaps
