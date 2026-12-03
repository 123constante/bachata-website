# Handover: ticket editor field errors + restored-draft banner (P317, P316)

Done: name/price errors under their rows (class `bad`, aria-invalid, scroll into view), cleared on typing / Free switch; restored-draft banner (warn default; "already in your list" variant with Save -> Back to tickets, no write, draft cleared, from the already-loaded `types` list passed as `existingNames`, no new query); offline wording; CSS exact from brief; new `errors.matrix.test.tsx` (failed on unfixed code: 12 failures), all 184 tests in tickets3 pass.
Note: the name/price check runs AFTER the sale-date checks (still before any write), so the existing "new ticket close in the past" test keeps passing unchanged.
Left: owner walks 390x844 on the Acer; PR open (gh PR creation is not possible from this worker).
