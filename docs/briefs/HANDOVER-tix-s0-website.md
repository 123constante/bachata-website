# HANDOVER tix-s0 website
Done: key fix (ticketSheetKey), draft hook, status map module + ticketModel re-exports, tests, inventory.
Left: PR not opened by worker (gh pr disallowed this run); wire map into screens is slice 1.
Verified: vitest organiser/tickets, p3/tickets, p3/v2 green; tsc 0 errors.
Not verified: browser walk 390x844; full TicketsV2 mount test (key function + sheet-level test instead); admin repo inventory; pre-ship; lint.

## Fix round 1 (brief BRIEF-tix-s0-website-fix1, independent review BLOCK)
Done:
- TicketSheetV2: the effect that re-derives an untouched form when sales arrive now compares the form against `formOfType(..., previous sold flag)` (ref `soldWas`), not `startJson` (already the new shape). Untouched form -> sold shape; a touched form is never overwritten.
- `baseKey` includes `soldAll > 0`: a draft made in the other shape is dropped.
- Draft save effect also depends on `draft.save`, so typing kept while sales arrived is re-saved under the new base (closing and reopening keeps it; found in self-review).
- `useTicketDraft.read()` ignores a draft whose `birds` entries or `early` (when present) are not objects.
- Tests (rerender): untouched -> sold shape; touched kept; touched survives close/reopen; unsold-shape draft dropped once sold; malformed bird/early draft ignored.
Run against the unfixed code first: "untouched -> sold shape" and "unsold-shape draft dropped" FAILED on old code; malformed-draft test FAILED on old read(). "touched form kept" PASSES on old code too (the old code never re-derived on this transition, so it cannot lose typing there); it guards the fix from over-reaching, it does not bite the old bug.
Verified: vitest src/modules/organiser/p3 + tickets: 291 files, 10668 passed; tsc 0 errors in branch files; check:mojibake clean.
Not verified: PR #2748 body "Fix round 1" section NOT added (this worker may not run gh/gh api; text above is the section to paste); browser walk 390x844 (no visual change; behaviour covered by component tests); pre-ship; lint chain; PR checks per job (cannot read CI without gh api); branch is one commit behind main (8f67286), not merged in.

## Fix round 2 (brief BRIEF-tix-s0-website-fix2, review 2748w-r2 BLOCK, money path)
Done:
- TicketSheetV2: ref `formSoldShape` = the sales state (sold / unsold) the price fields were built in. Set at open (from a restored draft's `sold` field, else `soldAll > 0`), updated when an untouched form is re-derived.
- `done()`: `shapeMismatch` (form shape != current `soldAll > 0`) -> NO write. Name, places, early tier kept as typed; only free/price/birds rebuilt in the current shape (`formOfType`); line `SHAPE_CHANGED` "Sales came in while you were editing. Check the price, then press Done again." (points at the price field, on screen). The next Done saves normally.
- Draft carries `sold` (4th file, one line in useTicketDraft.ts `TicketDraft.sold?`): without it a typed unsold-shape draft re-saved under the sold base (round 1 behaviour) would reopen looking sold-shaped and slip past the check. Brief said 3 files; this is the reason for the 4th.
- Tests (rerender): typed name + live step + 0 sales, rerender soldAll 3, Done -> no upsert/setPriceStep/removePriceStep, message shown, name kept, price 15.00; Done again -> one upsert (name Renamed, pricePence 1200 = base unchanged), no step write. Second test: same after close/reopen (draft path).
Run against the unfixed code first (41de819): BOTH new tests FAILED. Honest note (repeated from round 1): "a touched form is kept as typed" PASSES on the old code too; it guards over-reach, it was never red first.
Verified: vitest src/modules/organiser/p3 + organiser/tickets: 291 files, 10670 passed, 1 failed = ticketsLookC "flag on differs from flag off" which passes alone with and without this change (load flake, not this diff); tsc -p tsconfig.app.json: 49 errors total, 0 in branch files; check:mojibake clean.
Not verified: PR #2748 body "Fix round 1 and 2" section NOT added (worker barred from gh/gh api; paste the text below); browser walk 390x844 (no visual change apart from one existing err line; behaviour covered by component tests); real-data shape survey (no prod read this round); pre-ship; lint chain; PR checks per job (cannot read CI without gh api); branch still behind main 8f67286 (not merged in).

PR body section to paste:
## Fix round 1 and 2
- Round 1: untouched form re-derived to the sold shape when sales arrive; typed form kept; draft keyed on the sold flag; malformed drafts ignored.
- Round 2 (money): Done refuses to write when the form was built for the other sales state (`shapeMismatch`), keeps typing, rebuilds only the price, asks to check the price and press Done again. Tests fail on 41de819, pass now.
- NOT verified: browser walk 390x844, prod shape survey, CI per job, pre-ship.
