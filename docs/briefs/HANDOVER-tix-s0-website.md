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
