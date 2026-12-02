# BRIEF: ticketing slice 0 website, fix round 3 (independent review BLOCK, typed price lost)

Brief-version: 2
Size: 3 files, 90 lines
Repo: bachata-website. Branch: claude/tix-s0-website (existing PR #2748; push to it, no new PR). Design: no visual change (non-UI behaviour fix, no design link needed).
Read first: docs/review/2748w-r3.md (origin/claude/review-2748w-r3), src/modules/organiser/p3/v2/TicketSheetV2.tsx (lines 140-260), __tests__/ticketSheetDraft.test.tsx, docs/briefs/HANDOVER-tix-s0-website.md.

## What to build
BLOCKING. A ticket with no started price step (no steps, or future-only steps) builds identical sold and unsold forms. If the organiser typed in the form, the soldAll effect (~line 211-221) returns without updating formSoldShape, so Done sees a false shape mismatch and setPrice(g.price) puts the old price back: a typed 14.00, Free toggle or bird rows are lost.
1. In the soldAll effect, compute the old-shape form o and the new-shape form f first. If their free/price/birds are equal, set formSoldShape.current = now even for a touched form (nothing to re-derive). Optionally the same equality test in done() before the mismatch branch.
2. Keep the real mismatch behaviour (started step exists, shapes differ): write nothing, keep typed name/qty, rebuild price fields, show the message.
3. Nit: SHAPE_CHANGED copy must be neutral, e.g. "The sales count changed while you were editing. Check the price, then press Done again." (covers sold going to 0 too). Update tests that assert the old copy.
4. Test: no-step ticket, type price 14.00, rerender soldAll=3, Done: no error message, setPriceStep called once with 1400, t-price still shows 14.00. Run it against ebee905b0 code first and note in the handover that it fails. Keep the two existing fix2 tests green.
5. Update the PR body ("Fix round 3" section, honest "Not verified"). Do not merge. Append a handover note to docs/briefs/HANDOVER-tix-s0-website.md. No raw non-ASCII punctuation in JSX; use entities.

## What main lacks
- extends: shapeMismatch in done() (branch only) -- grep: shapeMismatch

## Files
- src/modules/organiser/p3/v2/TicketSheetV2.tsx (exists on the branch, edit in place)
- src/modules/organiser/p3/v2/__tests__/ticketSheetDraft.test.tsx (exists on the branch, edit in place)
- docs/briefs/HANDOVER-tix-s0-website.md (exists on the branch, edit in place)
