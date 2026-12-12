# Fix round 2 for website PR #3073 (New event, part E2)

Size: 3 files, 80 lines

Work on the existing branch `claude/new-night-e2` (head f5aa786c). Do not open a new branch or PR. Flag `organiserMatchCreate` stays off. Max 3 files, 150 changed lines.
Review report: fetch branch `claude/review-3073-r2` and read `docs/review/3073-r2.md` from it (findings N1 and A1).
All paths are under `src/modules/organiser/p3/new/`.

## Inventory first
In `useCreateSave.ts` list every `keyFor(` caller and say for each whether the same signature can be sent, landed, changed, then sent again. Put the list in the handover `docs/briefs/HANDOVER-new-night-e2-fix2.md`. Fix every re-sendable caller that has the fault (step keys for `sessions` and `repeat` at least). Report others, such as `cover`, `fields` and `discard`, and do not change them unless they have the same fault on this page.

## Fix N1: a change back to an earlier value is replayed, not applied
`keyFor(sig)` caches one idempotency key per signature. Sequence: programme A lands, B lands, back to A: A reuses its old key, the server returns the old reply and applies nothing, and the old `new_version` goes back into `version.current`.
Rule: when a re-sendable step LANDS, forget the cached keys for that step, so the next send of any content gets a new key. A retry of a lost reply (not landed) must still reuse its key.

## Fix A1: lost reply, then change back
On a failure at a re-sendable step, remove that step from `landedCmd`, so the next send always goes.

## Tests (write first, see them fail)
Add to `__tests__/resendChangedSteps.test.tsx`:
- A, B, A: three sessions sends with three different idempotency keys.
- Every session removed, then the same session added back unchanged: it is sent with a new key.
- B's reply is lost, change back to A: A is sent.
- A lost reply retried unchanged reuses the same key.
