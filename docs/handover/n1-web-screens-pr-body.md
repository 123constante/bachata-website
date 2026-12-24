## Summary
Screens now read lists in one batch call instead of one call per item. No visible change. The database functions are already live (admin migration 20270327160231).

Requests before -> after, per place (N = items):
- Admin organisers, 20 rows: 40 -> 2 (ownership + invites). "Show more" reads only the new rows.
- My events "Keep it going": one full workspace per live weekly series -> 1 repeat-rules call. The shown note still reads its own series workspace.
- Past nights: N raffle-night reads -> 1 per 50 series; up to 8 door lists -> 1 counts call.
- Compare nights: up to 8 door lists -> 1.
- Festivals hub (going on): N event views -> 1. Vendor page: N -> 1. Tickets: up to 6 -> 1. Every tab cancelled dates: N -> 1.
- Party week picker: up to 7 unread reads -> 1.
- "All later dates" teachers: N programme reads -> 1 per 200. Writes unchanged.

One shared loader (`src/lib/batchRpc.ts`) keeps each React Query key and each item's own error; a failed item behaves (and retries) as its single call did.

## Needs a decision
`check:dancer-area-isolation` FAILS: the brief puts a dancer-app file (party week picker) and shared screens in one PR, and that guard forbids the mix. Either add seams to the allowlist (orchestrator decision) or revert the last commit, which holds the whole party chat change (and remove the party line above).

## Other notes
- `tests/chunkClassifier.test.ts` expected list gains `batchRpc.ts`: it is pinned into `lib-event-rules` so no route gains a request (chunk count 515, same as main).
- 16 source files against the brief's 14 (the loader and the chunk pin).
- Existing test fakes now answer the batch forms through `tests/helpers/batchRpcFake.ts`; no assertion was removed or loosened.

## Verified on real data
- Shapes surveyed: prod counts, read only: 55 organisers, 12 live festival series, 44 live recurring series (1 with an end date, 42 recurring with no rule across all states), 42 ended series, 2 vendors. Batch function definitions and grants read with pg_get_functiondef (event_view_batch_p5 is open to anon; the others to signed-in users only).
- Checks run: tsc (clean). Unit tests: all pass except 17 in 5 files (live-database contract tests and integrityCouldNotRun) that fail the same way on main here. e2e legacy: 4 failures, P3 step with CI flags: 14 failures, all 18 also fail on main here. knip and mojibake pass. eslint error counts match main. Build: chunk cycle, lazy CSS and bundle-budget failures are the same as main here. check:dancer-area-isolation fails (above).
- NOT verified: no signed-in call against prod; first-load-requests and lighthouse could not run here; the batch answers in tests are fakes shaped from the function definitions.

## Phone QA
- Sizes checked: 390x844
- Walked: vendor page (3 events, one failing shows its id as before), admin organisers list and "Show more" (no sideways scroll), with faked data; the repo's e2e walk specs.
- Not verified: a real phone; Compare nights, My events note, Tickets, Every tab, teachers forward and party chat badges were not walked by hand (unit tests only).
