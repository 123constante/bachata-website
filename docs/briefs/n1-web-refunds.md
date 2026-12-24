# Brief: one read for the refund rows on the ticket list

Brief-version: 2

## What main lacks
- extends: the ticket list reads the refund summary of every cancelled date in one call -- src/modules/organiser/p3/tickets3/TicketListRefunds.tsx

## Files
src/modules/organiser/p3/door/refundData.ts
src/modules/organiser/p3/tickets3/TicketListRefunds.tsx
src/modules/organiser/p3/tickets3/__tests__/ticketListRefunds.test.tsx
src/modules/organiser/p3/tickets3/__tests__/ticketListRefunds.empty.test.tsx
src/modules/organiser/p3/v2/__tests__/refundOnNight.test.tsx
src/modules/organiser/p3/r4/__tests__/r4Refund.matrix.test.tsx
tests/batchReadsRefunds.test.ts

Branch `claude/n1-web-refunds`, from origin/main. This is a money read: no amount is recalculated and no refund write is touched.

The database function `organiser_night_refund_summary_batch_v1(p_nights jsonb)` is already live in prod: signed-in only, at most 60 per call, `p_nights` is an array of `{event_series_id, occurrence_id}`, and it returns one `{event_series_id, occurrence_id, ok, data | error}` per item in the same order, `data` being exactly what `organiser_night_refund_summary_v1` returns.

## Change
1. `refundData.ts`: add `fetchNightRefundSummaryBatched(seriesId, occurrenceId)` using `batchLoader` from `@/lib/batchRpc` with cap 60. Parse each answer with the same `parseRefundSummary`; errors are thrown, as in `fetchNightRefundSummary`.
2. `TicketListRefunds.tsx`: only the `useQueries` list uses the batched read. Query keys (`refundKeys.night`), `retry: 1`, `enabled` and all drawn rows and words stay as they are. `TicketListRefundDate` and `R4NightRefund` keep the single read.
3. Keep `organiser_night_refund_summary_v1` calls working: open tabs still use it.

## Tests
New `tests/batchReadsRefunds.test.ts`, each must fail if the behaviour breaks: several cancelled dates make one batch call with exactly those nights; amounts and order counts on the rows equal the single read; one refused date shows the error line while the others still show; Retry asks again only for the failed dates; a whole-batch failure shows the error line, not the empty invite; more than 60 dates split into two calls. Existing tests may use `tests/helpers/batchRpcFake.ts` to fake the batch. Do not delete, skip or loosen any test.

Checks before push: `npm ci --ignore-scripts`; `npx tsc --noEmit -p .`; `node scripts/check-knip.mjs`; `npx vitest run tests/batchReadsRefunds.test.ts src/modules/organiser/p3/tickets3 src/modules/organiser/p3/r4 src/modules/organiser/p3/v2`.

One commit. Report head SHA and check results, then stop.

Size: 7 files, 150 lines

## Six situations
- Signed out: n/a because the read is enabled only with a signed-in user, unchanged
- No signal: a failed batch read shows the existing error line with Retry
- Reload or Back: n/a because query keys are unchanged, so cached rows behave as before
- Second save: n/a because nothing saves; a refund re-reads its own date with the single read
- Account type: a manager still gets not_allowed per date and sees no refund rows; the server decides per item
- Off or not loaded: n/a because no switch is added
