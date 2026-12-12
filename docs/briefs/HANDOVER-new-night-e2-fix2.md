# Handover: new-night-e2 fix round 2 (PR #3073)

Fixes N1 and A1 from `docs/review/3073-r2.md`, all in `useCreateSave.ts` (+ tests in `resendChangedSteps.test.tsx`).

## `keyFor(` inventory
| Caller | Same signature can be sent, land, change, send again? | Action |
|---|---|---|
| step loop `${step.key}|${command}` (`sessions`, `repeat`, `date:<d>`, `create`, `live`, ...) | `sessions`, `repeat`: YES (A, B, A). `date:<d>`: command depends on the date only, cannot change. `create`/`live`: not re-sendable | Fixed: keys of a re-sendable step are dropped when it lands |
| `cover|${cmd}` | Cover is outside the re-send list; `done.delete('cover')` and the upload URL change the command each time | Not changed |
| `fields|${seq}|${sig}` | A sequence counter is in the signature, so it never repeats | Not changed |
| `create|${cmd}` | Sent once; a replay of a lost create is wanted | Not changed |
| `discard|${cmd}` | One-way, final | Not changed |

## Changes
- N1: `forgetStepKeys(step)` after a re-sendable step lands. A lost reply (not landed) keeps its key.
- A1: on failure at a re-sendable step, `landedCmd.delete(at)`, so the next send always goes.
- Tests: A,B,A = 3 keys; remove all then add back = new key; B lost then back to A sends A; lost reply retried reuses key.

Tests written first: 3 failed before the fix. After: `src/modules/organiser/p3/new` 39 files / 779 tests pass.
tsc run on this branch: 0 errors in useCreateSave.ts.

## Not verified
No browser walk at 390x844; flag `organiserMatchCreate` stays off. No PR body edit (gh unavailable here); PR #3073 body unchanged.
