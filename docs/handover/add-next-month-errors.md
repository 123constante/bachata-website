# Handover: Add next month, error lines (N2, N3 of web#3525)

Brief: `docs/briefs/BRIEF-add-next-month-errors.md` on `brief/add-next-month-errors` (v2). Ticket dt_b80a1de1b0ed.

## Done
- `monthFailure()` (src/modules/organiser/p3/model/addMonth.ts):
  - code `42501` (Postgres "permission denied", an anon call) now reads as `signedOut` ("Sign in again").
    Typed input survives: the sheet's existing `signIn()` saves the draft to sessionStorage before leaving.
  - a message naming `date_taken:` / `date_removed:` is read as `taken` (with its first date, so the
    sheet's Skip this date link shows) BEFORE `isVersionConflict` runs. `isVersionConflict` itself unchanged.
  - `first_date_past` -> `MONTH_COPY.pastServer` ("Not added. The first class has passed. Pick today or later.");
    the server message names only today, not the chosen date, so `MONTH_COPY.past(day)` cannot be used.
  - `not_a_course` -> `MONTH_COPY.notCourse` ("This is not a course, so it cannot have a next month.").
  - `command_failed`, `idempotency_conflict` left on the generic line (as briefed).
- Matrix tests added first and run against the unfixed code: 6 failed; after the fix 48/48 pass.
- AddMonthSheet.tsx untouched: on the `taken` kind `failSkip = fail.date`, so the date reaches Skip.

## Finding (not fixed, outside the brief's files)
Prod read (2026-12-22, read-only): `_cmd_series_add_block_p5` raises `date_taken: <d1, d2>` as its own
message; `version_conflict` is not raised in that function or in `owner_add_next_block_v1`, so it comes from
the shared command dispatcher, which checks `expected_version` BEFORE the block command runs. So on a truly
stale sheet the server sends a plain `version_conflict` and never `date_taken`: the order fix above cannot
change shot 10-A. The likely real fix is in AddMonthSheet.tsx: after the re-read on `conflict`, if
`monthProblem(...)` now finds a taken date, show that problem (with Skip) instead of the conflict line.
Needs a brief that allows the sheet.

## Verified
- vitest addMonth.matrix.test.ts: 48 passed (6 new cases failed on unfixed code first).
- Prod refusal strings read from pg_proc (SELECT only).

## Not verified
- No browser walk: the change is a pure model function; the sheet's render path is unchanged.
- Live anon call returning 42501 not reproduced on prod (no writes allowed); code taken from the brief.
