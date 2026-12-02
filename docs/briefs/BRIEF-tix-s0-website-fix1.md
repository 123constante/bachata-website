# BRIEF: ticketing slice 0 website, fix round 1 (independent review BLOCK)

Brief-version: 2
Size: 4 files, 200 lines
Repo: bachata-website. Branch: claude/tix-s0-website (existing PR #2748; push to it, no new PR). Design: no visual change (non-UI behaviour fix, no design link needed).
Read first: docs/briefs/HANDOVER-tix-s0-website.md, src/modules/organiser/p3/v2/TicketSheetV2.tsx (whole), useTicketDraft.ts, tests in src/modules/organiser/p3/v2/__tests__/ticketSheetDraft.test.tsx.

## What to build
1. BLOCKING. TicketSheetV2.tsx ~L202-210: the effect that re-derives an untouched form when `soldAll` arrives compares the form to `startJson`, which is recomputed each render from the NEW `p.soldAll`, so for a started/live price step the form (unsold shape) differs and the effect returns without re-deriving. Before this PR the key included `sheetSold > 0`, so the sheet remounted with `formOfType(..., true)`. Fix: compare the form against `formOfType(p.type, p.steps, p.basePence, <soldAll>0 as of the previous render>)` (keep the previous sold flag in a ref, update it after the compare), and only when equal replace the form with the new sold-shape. A form the user touched is never overwritten. Typed input is never lost.
2. Test with `rerender`: render with soldAll=0 on a type with a live price step, then rerender soldAll=3: untouched form becomes the sold shape; a touched form (typed name) is kept as typed. Both cases must fail on the old code (run them against the unfixed code first).
3. Add `soldAll > 0` to `baseKey` (TicketSheetV2.tsx ~L178) so a draft made in the other shape is dropped.
4. Nit, do it: `useTicketDraft.ts` `read()` validates each `birds` entry is an object and `early` (when present) is an object; otherwise the draft is ignored.
PR body: add a "Fix round 1" section and an honest "Not verified". Do not merge. Append a handover note to docs/briefs/HANDOVER-tix-s0-website.md.

## What main lacks
- extends: the sheet re-derives its form when sales arrive, comparing against the previous sold shape -- grep: soldWas

## Files
- src/modules/organiser/p3/v2/TicketSheetV2.tsx (new, exists on the branch, edit in place)
- src/modules/organiser/p3/v2/useTicketDraft.ts (new, exists on the branch, edit in place)
- src/modules/organiser/p3/v2/__tests__/ticketSheetDraft.test.tsx (new, exists on the branch, edit in place)
- docs/briefs/HANDOVER-tix-s0-website.md (new, exists on the branch, edit in place)
