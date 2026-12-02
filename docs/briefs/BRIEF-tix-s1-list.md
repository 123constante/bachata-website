# BRIEF: ticketing slice 1, B1 of 6: switch + new tickets list (four status words)

Brief-version: 2
Size: 6 files, 330 lines
Repo: bachata-website. Branch: claude/tix-s1-list (new PR). Design: mockup screen 1 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG (values pasted below). Research notes: C:/Users/ecual/.claude/research/ticketing-slice1-code.md (summary below).
Read first: src/modules/organiser/p3/v2/TicketsV2.tsx (list + row building), src/modules/organiser/p3/tickets/data.ts (useSeriesTypes, useSummary), src/modules/organiser/tickets/ticketStatus.ts (ticketStatusWord), src/modules/organiser/p3/shell/P3Routes.tsx:105-125, src/lib/featureFlags.ts.

## What to build
0. FIRST write INVENTORY.md (docs/briefs/INVENTORY-tix-s1-list.md) BEFORE drawing or building: every field, state and option of today's ticket list from the admin app, the current Website (TicketsV2 and v1 TicketsEntry) and the public buyer page, each with file:line, GAPs listed (anything the new list drops), ending with a coverage count (N items, N covered, N gaps). Add it to the PR.
New switch `ticketEditorV3` (env VITE_ENABLE_TICKET_EDITOR_V3, default off; add to featureFlags.ts and .env.example like organiserEditorV2). With the switch OFF nothing changes anywhere (add a test that the old route still renders TicketsV2).
With it ON, route `events/:seriesId/tickets` renders a new `TicketList` (new folder src/modules/organiser/p3/tickets3/) instead of TicketsV2; it wins over the organiserEditorV2 route (P3Routes.tsx:117). Also point the Tickets-tab entry and `events/:seriesId/all` ticket link at the same route when ON only if that is a one-line change; otherwise list the places in the PR body as follow-up.
1. ticketListModel.ts: pure fn rows(types, summary) -> {id,name,word(ticketStatusWord),reason,line} where line = price ("£30" / "Free") + " · N of M sold" + sale-window text if sales_open_at/close_at exist ("sales open 31 Dec, close 5 Feb"), early bird "5 left at this price" when open tier. Reuse formatPence and existing early-bird helper (p3/tickets/earlyBird.ts); never a second copy of status words.
2. TicketList.tsx: header "Tickets" + series name, one card per ticket, big "Add a ticket" button at the bottom. For now "Add a ticket" and tapping a card go to the existing sheet flow of TicketsV2 unchanged (B2 adds the new editor); if that cannot be reused in 5 files, navigate to route `events/:seriesId/tickets/new` which renders a "Coming soon" stub ONLY while switch is on (switch is off in prod).
3. States: empty (no tickets: one sentence + the big button), loading skeleton, error with Retry, 100+ rows (no slicing), past/ended event (cards read-only, word Ended), manager (no money: show no revenue). Typed input irrelevant here.
4. Test: table-driven matrix (every status x free/paid x early bird x sale window x empty x 101 rows x manager) with the shared status mapping; one flag-off route test.

## Exact CSS (mockup; use px, NOT rem: the public site html font-size is ~13.5px on phones)
Page: top bar padding 12px 14px, border-bottom 1px solid #dcdcd6, title 16px/700, subtitle 12px #62625c weight 400. Body padding 12px 14px, flex column, gap 9px.
Card: border 1px solid #dcdcd6, border-radius 12px, padding 10px 12px, background #fff; name display:block bold; detail 12px #62625c.
Pill: inline-block, 11px, weight 700, padding 2px 8px, radius 99px, background #f6f6f2, border 1px solid #dcdcd6; On sale colour #2b7a3d; Sold out colour #b3261e; Not on sale and Ended colour #62625c.
Big button: background #e8590c, colour #fff, weight 700, centred, radius 12px, padding 13px, font 15px, margin-top auto (min tap height 44px). Light only.
Dashboard-look rules apply (.claude/rules/dashboard-look.md): one job, one big button, plain white.

## What main lacks
- new: ticketEditorV3 flag and tickets3/ folder -- grep: ticketEditorV3

## Files
- src/lib/featureFlags.ts (edit), .env.example (edit)
- src/modules/organiser/p3/tickets3/ticketListModel.ts, TicketList.tsx (new), __tests__/ticketList.matrix.test.tsx (new)
- src/modules/organiser/p3/shell/P3Routes.tsx (edit, one route line + lazy import)

## Rules
Do not remove or restyle v1/v2. No raw non-ASCII punctuation in JSX (entities). Files over 2 KB via scripts/safe-edit.py / safe-write.py. PR body from template with "## Verified on real data" (shape survey counts only: ticket statuses x free/paid x early bird x sale window across prod) and an honest "Not verified". Do not merge. Push early.
