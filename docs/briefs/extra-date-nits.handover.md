# Handover: extra date review nits (flag organiserExtraDate, off)
- `addDateProblem` (shared/addDate.ts) now also maps to the session-changes line: `invalid_payload: the programme of this date would span more than 20 hours`, `permission_denied: session N carries a key ...`, `permission_denied: session N type is admin-only ...`.
- No existing match removed.
- addDate.test.ts: three cases added to the programme refusal table; they failed on the old code (3 failed), pass now.
- typeKind.test.ts: real course kind is `'course'` (was `'course_pass'`).
- Verified: vitest shared + tickets, tsc --noEmit, check:mojibake (see commit).
- Not verified: no browser walk (flag off, copy-only change).
