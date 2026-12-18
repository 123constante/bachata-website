# BRIEF: refresh stale who's-going snapshots on PR #3493 (going faces C, CI fix)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-faces-c-ui (EXISTING; check out at origin head 0a252a533 and push to it; PR #3493 stays the same, no new PR)
Lane: normal, Sonnet. Test-snapshot fix only.
Size: 1 file, 120 lines
Design: none (test snapshot)

## What main lacks
- changes: the event-page "Who's going" regression snapshots match the new faces tile -- grep: Who’s going at '390x844'

## Files
tests/regression/today/__snapshots__/eventRsvp.today.test.tsx.snap

## Inventory first
Write INVENTORY.md in handover notes: the 14 mismatched snapshots (names), and for each whether the diff is only the intended faces tile / line / number change. GAPs listed.

## What to do
CI unit-shard 1/4 fails: 14 snapshots in tests/regression/today/eventRsvp.today.test.tsx ("event page Who’s going at '390x844'", signed out, anonymous session, signed in not going, signed in going, cancelled night, ...). The PR changed RsvpBlock on purpose (faces tile, new line text). Run that test, READ every snapshot diff, confirm each is only the intended change (faces tile, "N going" kept, line text, locked label, cancelled line). If any diff looks unintended (a name or photo shown signed out, an Undo, a missing locked label), STOP and report instead of updating. Otherwise update only that snapshot file (vitest -u on that one test file). Do not edit app code. Also note whether the "FAIL plan hygiene --norender" lines in the shard log are pre-existing noise (they come from a passing test) - report only.

## Done when
`npx vitest run tests/regression/today/eventRsvp.today.test.tsx` passes. One push. Stop after the push and report.
