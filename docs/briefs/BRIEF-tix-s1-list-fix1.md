# BRIEF: ticketing slice 1, B1 fix round 1 (review 2753-r1 FAIL)

Brief-version: 2
Size: 5 files, 120 lines
Repo: bachata-website. Branch: claude/tix-s1-list (EXISTING PR #2753, push to it, no new PR). Review: docs/review/2753-r1.md on branch claude/review-2753-r1 (summary below). Mockup: screen 1 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG.
Read first: src/modules/organiser/p3/tickets3/ticketListModel.ts, TicketList.tsx, ticketList.css, __tests__/ticketList.matrix.test.tsx.

## What to fix (all in src/modules/organiser/p3/tickets3/)
0. FIRST update INVENTORY.md (docs/briefs/INVENTORY-tix-s1-list.md, already in the PR) BEFORE drawing or building: re-check every field, state and option of today's ticket list from the admin app, the current Website (TicketsV2) and the public buyer page, each with file:line, GAPs listed, ending with an updated coverage count (N items, N covered, N gaps). Items 1-10 below then change code.
1. CI red: ticketListModel.ts:16 `month: 'short'` -> `'long'`. Update test expectations (lines ~34, 49, 50) to "sales open 31 December, close 5 February", "sales open 31 December", "sales close 5 February". Update doc comments at model lines ~12 and ~22.
2. Early bird price: when the early tier is open (eb non-null) the first part of the line is the EARLY price (formatPence of the early price), not the base price. Add a matrix case asserting the price part with eb set, and a case with early tier closed / 0 left.
3. Visible reason: when word is not "On sale" render the reason as its own visible line (`<span className="tix3-detail">`), not only `title=`. For Ended show "sales closed <date>" in place of the sale-window text, as the mockup does.
4. Layout to mockup: pill goes INSIDE the bold name element after the name with a leading space (mockup `.c b{display:block}`); remove both `margin-top: 3px` values; text colour #1a1a1a (not #1d0a03).
5. Unknown sales: when sales data is missing (summary failed) leave out the "N of M sold" part (say "M tickets"); never print "0 of M sold". Change the test that locks the old behaviour.
6. Free ticket (pricePence 0): say "reserved" not "sold" ("Free · 0 of 5 reserved").
7. Recurring: when a ticket has an occurrenceId, add its date to the name or line so two "General" rows differ. Add a matrix row for a one-off whose only date is cancelled: decide the word (Ended or Not on sale, via the shared ticketStatusWord map, never a new copy) and test it.
8. Tests: replace the flag-off regex-on-source test with a real render of P3Routes in a MemoryRouter at the tickets route with flags mocked, asserting TicketsV2's title; add a manager case (no money shown).
9. Nits: back link min-height 44px (inline-block, line-height 44px); merge the two imports from the same module in TicketList.tsx.
10. PR body: add the line "Do not turn ticketEditorV3 on for anyone before B2 (card tap and Add a ticket go to a Coming soon stub; Stripe connect, pay-at-door, ways-in blocks are hidden)".

## What main lacks
- nothing new: the fixes apply to code already on branch claude/tix-s1-list (PR #2753); main has no tickets3/ folder yet -- grep: ticketEditorV3

## Files
- src/modules/organiser/p3/tickets3/ticketListModel.ts, TicketList.tsx, ticketList.css (edit)
- src/modules/organiser/p3/tickets3/__tests__/ticketList.matrix.test.tsx (edit)
- docs/briefs/INVENTORY-tix-s1-list.md (edit)

## Rules
Do not touch v1/v2. Use px, not rem. No raw non-ASCII punctuation in JSX (entities). Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the tickets3 tests and src/modules/organiser/__tests__/consistency.matrix.test.tsx locally and make them pass before pushing. Do not merge. Push early.
