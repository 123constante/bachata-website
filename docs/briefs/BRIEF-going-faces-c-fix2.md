# BRIEF: fix stale mock + snapshots in eventRsvp.today test on PR #3493 (going faces C, CI fix 2)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-faces-c-ui (EXISTING; check out at origin head e4f2efc6f and push to it; PR #3493 stays the same, no new PR)
Lane: normal, Sonnet. Test-only fix.
Size: 2 files, 150 lines
Design: none (test)

## What main lacks
- changes: eventRsvp.today test mocks the new faces RPC so the faces tile renders -- grep: get_nights_going_people_v1

## Files
tests/regression/today/eventRsvp.today.test.tsx
tests/regression/today/__snapshots__/eventRsvp.today.test.tsx.snap

## Inventory first
Write INVENTORY.md in handover notes: the mock change and, per viewer row (7 rows x 2 viewports), whether the new snapshot is the intended tile.

## What to do
Read docs/handover/2026-12-18-going-faces-c-fix1-stopped.md on the branch. The event page now reads get_nights_going_people_v1 (src/modules/going/goingRpc.ts parser, useNightGoing faces:true). The test mock (~lines 102-113) still answers get_nights_going_v1 in the old shape, so every snapshot shows "Couldn't load who's going." Change the mock to answer get_nights_going_people_v1 in the exact shape goingRpc.ts parses (signed out: names/photos/ids null, kind only; signed in: names). Keep the old mock too if other code still calls it. Re-run; READ every diff: only faces tile, "N going" number, line text, locked label, cancelled line may change. Anything else (a name/photo signed out, an Undo, error state left) = STOP and report. Then `vitest -u` on that one file only. No app code edits.

## Done when
`npx vitest run tests/regression/today/eventRsvp.today.test.tsx tests/client/rsvpBlock.test.tsx` passes. Tests-only: delete the ## Phone QA section of the PR body. One push. Stop after the push and report.
