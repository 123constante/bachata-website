# going-faces-c-fix1: STOPPED, snapshots NOT updated

Ran `npx vitest run tests/regression/today/eventRsvp.today.test.tsx` at 0a252a5: 14 failed, 30 passed.

## INVENTORY (14 mismatches: 7 viewer rows x 2 viewports 390x844 and desktop)
Rows: signed out, anonymous session, signed in not going, signed in going, closed cancelled night, closed ended night, closed series not live (draft).
Every one has the SAME diff: expected `text "4"`, `text "going"` (or "went" / "had said they were going"), and the faces button ("Ana, Leo and 2 others ›"); received `text "Couldn't load who's going."` + `button "Try again"`.
That is the load-error state, not the intended faces tile. NOT an intended change -> GAP on all 14. Per the brief, no `-u`.

## Likely cause (not fixed; app code and other tests are out of brief)
The test's `get_nights_going_v1` mock (lines ~102-113) returns the old reply shape; the new `src/modules/going/goingRpc.ts` parser rejects it, so RsvpBlock shows the error. The fix is the mock (and maybe new RPC names in goingRpc.ts: get_nights_going_people_v1 etc.), then re-run and re-read the diff, then `-u`.

## Next steps
1. Update the mock in tests/regression/today/eventRsvp.today.test.tsx to the shape goingRpc.ts parses.
2. Re-run, read each diff (faces tile / line / locked label / cancelled line only), then `vitest -u` on that file.

"FAIL plan hygiene --norender" noise: not checked (CI shard log not reachable here).
tsc: not run (no code changed). Verified: failure diffs read. Not verified: any fix.
