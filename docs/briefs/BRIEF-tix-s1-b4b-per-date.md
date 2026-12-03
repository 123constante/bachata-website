# BRIEF: ticketing slice 1, B4b per-date ticket stock (READ-ONLY list) in the ticket editor

Brief-version: 2
Size: 5 files, 330 lines
Mockup: screen 3 ("Recurring party: stock per date") of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG. The mockup's bottom button "Change stock for one date", the "Waitlist: off" text and the grey "Example dates" note are NOT built (see Rules).
Repo: bachata-website. Branch: claude/tix-s1-b4b (new PR off main, switch ticketEditorV3 stays OFF). Brief branch: brief/tix-s1-b4b.
Read first: src/modules/organiser/p3/tickets3/TicketEditor.tsx (Loaded at the bottom: the summary is already read with useSummary(orgId, false); the "per date" hint at t-per-date; the t-sold line), src/modules/organiser/p3/tickets3/ticketListModel.ts (dayOf, ListDate, ticketListRows), src/modules/organiser/tickets/ticketsApi.ts lines 60-115 (NightSold, SalesWithNights, parseSummary: `nights` per type from ticket_sales_summary_v2), src/modules/organiser/p3/v2/TicketsV2.tsx lines 198-212 (how v2 already reads a series-wide type's per-night sold count: never invented, 0 when the night is absent), src/modules/organiser/shared/dateWords.ts (fullDate: full weekday + full month, ONE formatter), src/modules/organiser/tickets/ticketStatus.ts (the four words), src/modules/organiser/p3/v2/editorModel.ts upcomingOf, src/lib/londonDate.ts londonTodayKey.

## Facts (checked on origin/main 0cc9bcbc0 and prod, counts only, 2026-12-03)
- A series-wide ticket (occurrence_id null) on a recurring event has ONE capacity that applies to EVERY night: the server counts per night in ticket_night_counts and answers it in ticket_sales_summary_v2 `ticket_types[].nights[] {occurrence_id, tickets_sold}`. So "left on a date" = max(0, capacity - that night's tickets_sold). No new read, no new RPC, no write.
- Prod shapes: recurring live series-wide on-sale tickets: 5 paid + 1 free; only 1 of them has any night with sales. Recurring series up to 127 dates (1 series over 100). 156 cancelled dates site-wide. Recurring night-bound tickets (occurrence_id set) exist only on archived series. Festivals: 12 series-wide tickets, 1 date each.
- ws.dates holds at most the NEWEST 100 dates of a series (selfServeApi.ts:245, lifeLabel.ts:9), so upcoming dates are always inside it for today's data, but the list must say when the read is full.

## What to build
0. FIRST update the INVENTORY.md for this slice, docs/briefs/INVENTORY-tix-s1-editor.md: add a "Per-date stock" block. Re-check every per-date stock field, state and option in the admin app (repo bachata-admin-11april; no ticket form there = write "none (admin app has no ticket form)", not a gap), v1 TypeSheet (src/modules/organiser/p3/tickets/TypeSheet.tsx), TicketsV2 perDate (TicketsV2.tsx:209-211) and the public buyer page (what a buyer sees on a sold-out night of a recurring event), each with file:line. Mark "per-date sold/left (read-only)" covered when done; list "per-date stock override" as NOT covered, reserved for the owner. End with ONE coverage count line (count the lines you add; do not copy an old count).
1. Pure model in ticketListModel.ts: `export function perDateRows(type, nights, dates, today, opts?)` returning `{ rows: PerDateRow[]; past: number; capped: boolean }`, where PerDateRow = `{ id; label; word: TicketWord; line }`.
   - Only for a series-wide type (`type.occurrenceId === null`); a night-bound type or a one-off event gets no list (caller does not render it).
   - `label` = fullDate(occurrence_date, today) ("Friday 5 December"; year only when not this year: "Friday 8 January 2027"). Never short weekday or month names (G1 in consistency.matrix.test.tsx).
   - Rows = upcomingOf(dates, today) (date key >= today, London), soonest first. `past` = number of dates before today (shown as one line, not rows).
   - Word per date, in this order: date cancelled -> 'Ended', line "This date is cancelled"; ticket status closed, or salesCloseAt in the past -> 'Ended' (ticketStatusWord reason); ticket status draft/paused -> 'Not on sale' (ticketStatusWord reason); sold for that night >= capacity -> 'Sold out'; else 'On sale'. Sold out on one date never changes another date.
   - `line` when counts are known: "31 of 80 sold · 49 left" ("reserved" instead of "sold" for a free ticket, same rule as ticketListRows); sold out: "80 of 80 sold". A night missing from `nights` = 0 sold (never invented, same as TicketsV2:211).
   - `nights === undefined` (summary failed or not loaded): line "Sales count not available right now.", word from the ticket status only (never 'Sold out', never "0 of 80").
   - `capped` = dates.length >= 100.
2. TicketEditor.tsx: Loaded passes `dates={ws.dates ?? []}` (widen the ws type with `dates?: readonly ListDate[]`) and `nights` = the summary type's `nights` (undefined while loading or on refusal/error). TicketEditorForm renders a section `data-testid="t-pd"` only when: not a new ticket, `!p.oneOff`, `!p.type.occurrenceId`. Place it directly under the t-sold line, above Save. Contents:
   - heading "Stock per date" (h2, .tix3-pd-h), then hint `Each date has its own ${capacity} tickets.` (uses the STORED capacity, not the typed "How many").
   - `<ul aria-label="Stock per date">` of rows: `<li class="tix3-card">` with `<b class="tix3-name">{label} <span class="tix3-pill tix3-pill-{on-sale|sold-out}">{word}</span></b><span class="tix3-detail">{line}</span>` (same pill classes the list uses; word is text, so colour is never the only signal).
   - first 12 rows, then a button "Show 12 more dates" (t-pd-more) adding 12 each tap; hidden when all shown.
   - `past > 0`: hint "{n} past date(s) not shown." (t-pd-past). `capped`: hint "Showing the newest 100 dates." (t-pd-capped). No upcoming rows: "No dates coming up. Add dates on the event page." (t-pd-empty).
   - summary loading: one .tix3-card.tix3-skel with aria-busy="true" (t-pd-loading) in place of the rows.
   - Read-only: no buttons on rows, no inputs, nothing in the section touches form state, draft or save. Saving an untouched ticket still sends nothing.
3. Same for owner and manager (counts only, money never shown: the editor already reads useSummary(orgId, false)). Ended event (readOnly): the list still shows, every row word from rule 1.
4. ticketList.css: add the section classes below, nothing else changed.

## Mockup CSS (paste exact values; class names inside .tix3 in ticketList.css)
Section .tix3-pd: display flex; flex-direction column; gap 9px; margin 0 0 9px. List .tix3-pd ul: list-style none; margin 0; padding 0; display flex; flex-direction column; gap 9px. Heading .tix3-pd-h: font-size 14px; font-weight 700; margin 0. Row card = existing .tix3-card (border 1px solid #dcdcd6; border-radius 12px; padding 10px 12px; background #fff). Row title = existing .tix3-name (display block; font-weight 700; font-size 14px). Row line = existing .tix3-detail (display block; font-size 12px; color #62625c). Pill = existing .tix3-pill (display inline-block; font-size 11px; font-weight 700; padding 2px 8px; border-radius 99px; background #f6f6f2; border 1px solid #dcdcd6; color #62625c); On sale .tix3-pill-on-sale color #2b7a3d; Sold out .tix3-pill-sold-out color #b3261e; Not on sale and Ended keep #62625c. More button .tix3-pd-more: border 1px solid #dcdcd6; border-radius 12px; padding 11px; font-weight 600; text-align center; background #fff; min-height 44px; width 100%; font-size 14px. Hints = existing .tix3-hint (font-size 12px; color #62625c; margin 0). px not rem (html is about 13.5px on phones).

## Situations (each is a test)
- Empty: recurring event with no upcoming dates -> t-pd-empty line, no rows.
- Lots: 127 dates (prod max) and 100 dates (read cap) -> 12 rows, Show 12 more -> 24; t-pd-capped shows at 100; no horizontal scroll at 390 wide (label + pill wrap).
- Past: dates before today hidden, t-pd-past "3 past dates not shown."; London boundary typed with real values: now 2026-03-29T23:30:00Z (London 00:30 on 30 March, BST) -> 2026-03-29 is past; now 2026-10-25T23:30:00Z (London 23:30 on 25 October, GMT) -> 2026-10-25 is still upcoming.
- Cancelled: one cancelled date reads Ended "This date is cancelled", the dates around it keep their own words.
- Sold out one night: 80 of 80 on one date -> that row Sold out, the next date On sale "4 of 80 sold · 76 left".
- Ticket not on sale (draft/paused) and ticket ended (closed, or salesCloseAt in the past): every row uses that word.
- Free ticket: "reserved" wording.
- Summary failed / slow phone: nights undefined -> "Sales count not available right now.", no Sold out, no 0 counts; loading -> t-pd-loading skeleton with aria-busy; the rest of the editor stays usable and typed name/price/qty are kept when the summary arrives or fails.
- Manager role: same list, no money anywhere in the section.
- Not shown: new ticket, one-off event, night-bound ticket (occurrenceId set), switch off (route not reachable).
- Full month names: no "Dec", "Fri" etc. in any row (assert against /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/).
- Accessibility: list has aria-label; pill word is text; More button is a real button with min-height 44px.
Failure list: summary RPC error, summary refusal (ok=false), a night id in `nights` that is not in dates (ignored), a date in dates with no night (0 sold), capacity 0 (line "0 of 0 sold", word Sold out only if on sale). Typed input is never lost on any of these.

## What main lacks
- the ticket editor has no per-date stock list for a series-wide recurring ticket -- grep: perDateRows

## Files
- src/modules/organiser/p3/tickets3/ticketListModel.ts (edit: perDateRows, ~60 lines)
- src/modules/organiser/p3/tickets3/TicketEditor.tsx (edit: pass dates + nights, render section, ~50 lines)
- src/modules/organiser/p3/tickets3/ticketList.css (edit: .tix3-pd classes only, ~8 lines)
- src/modules/organiser/p3/tickets3/__tests__/perDate.matrix.test.tsx (new: model matrix + editor render tests for every situation above; must fail on main because perDateRows and t-pd do not exist, ~190 lines)
- docs/briefs/INVENTORY-tix-s1-editor.md (edit: Per-date stock block)

## Rules
READ-ONLY: no write, no new RPC, no migration, no stock-per-date override (a ticket_types row with occurrence_id per date is a stored-data choice reserved for the owner; do not build "Change stock for one date", not even a disabled button). With the switch off nothing changes anywhere. Do not touch v1 TypeSheet, TicketSheetV2 or TicketsV2. Use fullDate for every date (full weekday and month). Entities for punctuation in JSX (&middot; for the dot, &hellip;, &rsquo;); model strings may use · like SD_OFF_LINE does. Files over 2 KB via scripts/safe-edit.py (safe-write.py for the new test file if over 2 KB). Run the tickets3 tests and src/modules/organiser/__tests__/consistency.matrix.test.tsx locally; both must pass before pushing. Push early. Do not merge. PR body gets "## Verified on real data" (owner-side fills it) and "Phone QA". End the final commit subject with the worker-done marker.
