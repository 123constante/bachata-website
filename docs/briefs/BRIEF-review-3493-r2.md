# BRIEF: independent delta review of website PR #3493 (round 2, test-only delta)

Brief-version: 2

Size: 1 files, 60 lines

## What main lacks
- changes: review doc for PR 3493 round 2 -- grep: 3493-r2

## Files
docs/review/3493-r2.md

## Head under review
`604f787d8c52d4b266b82f582e2c267740b85224` on `claude/going-faces-c-ui`. Round 1 (PASS WITH NITS, head 0a252a533) is `docs/review/3493-r1.md` on branch `claude/review-3493-r1`. Read ONLY the delta `0a252a533..604f787d8` (test mock + snapshot file + handover doc). Do not change code.

## Attack these
- The new mock in tests/regression/today/eventRsvp.today.test.tsx: is it the exact shape src/modules/going/goingRpc.ts parses? Does it hide a signed-out leak (names/photos sent to a signed-out viewer)?
- Snapshot diff: only faces-button accessible names change? Any Undo, error state, or signed-out name in the new snapshots?
- No app code in the delta (confirm with git diff --stat).

## Run
`npx vitest run tests/regression/today/eventRsvp.today.test.tsx tests/client/rsvpBlock.test.tsx`.

## Output
docs/review/3493-r2.md on your own branch claude/review-3493-r2, with a `## Verdict: PASS` / `PASS WITH NITS` / `BLOCK` heading and `## Hard-tier: PASS` line like r1. Push, then stop.
