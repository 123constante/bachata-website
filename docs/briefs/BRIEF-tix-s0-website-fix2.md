# BRIEF: ticketing slice 0 website, fix round 2 (independent review BLOCK, money path)

Brief-version: 2
Size: 3 files, 150 lines
Repo: bachata-website. Branch: claude/tix-s0-website (existing PR #2748; push to it, no new PR). Design: no visual change (non-UI behaviour fix, no design link needed).
Read first: docs/briefs/HANDOVER-tix-s0-website.md, src/modules/organiser/p3/v2/TicketSheetV2.tsx (whole), src/modules/organiser/p3/v2/TicketsV2.tsx (done/writeTicket), useTicketDraft.ts, __tests__/ticketSheetDraft.test.tsx. Review doc: origin/claude/review-2748w-r2 docs/review/2748w-r2.md if present.

## What to build
BLOCKING (money). Today a typed form survives a sales-count refresh, but it stays in the UNSOLD shape. Then Done passes sold>0 to writeTicket, which takes the sold path with an unsold-shaped form: a name-only edit drops the live price (trace GBP 15 -> 10) and adds a second copy of the started step with a past date.
1. Track which shape the form was built in (a ref or field: formSoldShape = soldAll>0 at build time).
2. In done(): if the form's shape differs from the current soldAll>0, write NOTHING. Keep every typed value (name, places, text). Rebuild only the price fields in the current shape, show a one-line message ("Sales came in while you were editing. Check the price, then press Done again."), and let the next Done save normally.
3. Tests (rerender style): type a name on a type with a live price step and 0 sales, rerender soldAll=3, press Done: expect no write call, the message shown, the typed name still there; press Done again: one write with the sold path and the original price unchanged. Run it against the pre-fix code first and note it fails.
4. Honest test note: the "a touched form is kept as typed" test passes on the old code too; say so in the handover, do not claim it was red first.
5. PR body: add a "Fix round 1 and 2" section and an honest "Not verified". Do not merge. Append a handover note to docs/briefs/HANDOVER-tix-s0-website.md. Raw non-ASCII punctuation in JSX is forbidden; use entities.

## What main lacks
- extends: done() refuses a write when the form shape no longer matches the sales count -- grep: shapeMismatch

## Files
- src/modules/organiser/p3/v2/TicketSheetV2.tsx (exists on the branch, edit in place)
- src/modules/organiser/p3/v2/__tests__/ticketSheetDraft.test.tsx (exists on the branch, edit in place)
- docs/briefs/HANDOVER-tix-s0-website.md (exists on the branch, edit in place)
