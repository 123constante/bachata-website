# Re-check round 2: PR 3837 (webadminjob1)

Scope: merge resolution of NightBody.tsx, and the admin retry in selfServeApi.ts plus its test, since the last reviewed head.

## Verdict: PASS WITH NITS

head 1434fbadc0f653368efc22903560f5771036b551

Evidence:
- The NightBody.tsx conflict resolution is in scope: viewerRole is declared at line 221 and used by detailNow at line 356, so the resolved line compiles by reading.
- The previous block was readOwnVenueDates (p3/data/venueChange.ts) calling fetchDateDetailBatched as organiser. It now retries as admin on viewer_role_mismatch, so an admin's venue move no longer throws. Closed.
- Batch item refusals reject with the item's error object (batchLoader in src/lib/batchRpc.ts), so isRoleRefusal sees the refusal message.
- A non-admin still gets the refusal: the admin retry is refused too and the error is thrown. Covered by the third test.
- Nit: two stacked JSDoc blocks above fetchDateDetail; a non-admin now makes one extra server call before the refusal (the code comment says so).
- Not run: no installs, tests or tsc on this PC. CI runs them.
